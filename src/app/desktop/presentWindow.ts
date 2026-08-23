/**
 * Svelte action that presents the frameless window for the view it's applied to.
 *
 * The element it's attached to is the "content" the window is sized to (a panel
 * card, or the timer pill), so the transparent window always hugs what's visible
 * — no dead-zone margin. It also sets the window chrome for the presentation:
 *
 * - `panel`   — setup / end-of-day: centered, in the taskbar.
 * - `overlay` — timer / overtime: corner-placed, no taskbar.
 *
 * Whether the window stays above other windows is per-presentation
 * (`alwaysOnTop`), so each state can decide independently.
 *
 * Re-fits on any content size change. No-op outside Tauri so plain-browser dev
 * keeps working.
 */
import {
    currentMonitor,
    getCurrentWindow,
    LogicalSize,
    PhysicalPosition,
} from '@tauri-apps/api/window';

export type WindowPresentation =
    | { mode: 'panel'; alwaysOnTop: boolean }
    | { mode: 'overlay'; position: string; alwaysOnTop: boolean };

/** Gap kept between the overlay and the screen edge, in logical pixels. */
const EDGE_MARGIN = 16;

function isTauriAvailable(): boolean {
    return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

function samePresentation(a: WindowPresentation, b: WindowPresentation): boolean {
    if (a.mode !== b.mode || a.alwaysOnTop !== b.alwaysOnTop) {
        return false;
    }

    return a.mode === 'panel' || a.position === (b as typeof a).position;
}

export function presentWindow(node: HTMLElement, presentation: WindowPresentation) {
    if (!isTauriAvailable()) {
        return;
    }

    const appWindow = getCurrentWindow();
    let current = presentation;
    let destroyed = false;

    async function applyChrome(): Promise<void> {
        if (destroyed) return;

        try {
            // Each state decides independently whether it floats above other windows.
            await appWindow.setAlwaysOnTop(current.alwaysOnTop);

            if (destroyed) return;

            await appWindow.setSkipTaskbar(current.mode === 'overlay');
        } catch (error) {
            console.warn('[touchgrass] failed to apply window chrome:', error);
        }
    }

    async function applySizeAndPlace(): Promise<void> {
        if (destroyed) return;

        const rect = node.getBoundingClientRect();

        if (rect.width < 1 || rect.height < 1) {
            return;
        }

        const width = Math.ceil(rect.width);
        const height = Math.ceil(rect.height);
        console.info(`[touchgrass] fit window (${current.mode}) to ${width}x${height}`);

        try {
            if (destroyed) return;

            await appWindow.setSize(new LogicalSize(width, height));

            if (destroyed) return;

            if (current.mode === 'panel') {
                await appWindow.center();
                return;
            }

            await placeInCorner(rect, current.position);
        } catch (error) {
            console.warn('[touchgrass] failed to size/place window:', error);
        }
    }

    async function placeInCorner(rect: DOMRect, position: string): Promise<void> {
        const monitor = await currentMonitor();

        if (!monitor) {
            return;
        }

        const scale = monitor.scaleFactor;
        const width = Math.ceil(rect.width * scale);
        const height = Math.ceil(rect.height * scale);
        const margin = Math.round(EDGE_MARGIN * scale);

        const left = monitor.position.x + margin;
        const right = monitor.position.x + monitor.size.width - width - margin;
        const centerX = monitor.position.x + Math.round((monitor.size.width - width) / 2);
        const top = monitor.position.y + margin;
        const bottom = monitor.position.y + monitor.size.height - height - margin;
        const centerY = monitor.position.y + Math.round((monitor.size.height - height) / 2);

        const targets: Record<string, [number, number]> = {
            'top-left': [left, top],
            'top-right': [right, top],
            'bottom-left': [left, bottom],
            'bottom-right': [right, bottom],
            'top-center': [centerX, top],
            'bottom-center': [centerX, bottom],
            center: [centerX, centerY],
        };

        const [x, y] = targets[position] ?? targets['bottom-left'];

        await appWindow.setPosition(new PhysicalPosition(x, y));
    }

    const observer = new ResizeObserver(() => void applySizeAndPlace());
    observer.observe(node);

    void (async () => {
        // Some Linux WMs / WebKitGTK impose a minimum window size that keeps the
        // window larger than small content (e.g. the timer pill). Relax it so the
        // window can hug the content on every state.
        try {
            await appWindow.setMinSize(new LogicalSize(1, 1));
        } catch (error) {
            console.warn('[touchgrass] failed to relax minimum window size:', error);
        }

        await applyChrome();
        await applySizeAndPlace();
    })();

    return {
        update(next: WindowPresentation): void {
            if (samePresentation(current, next)) {
                return;
            }

            current = next;
            void applyChrome();
            void applySizeAndPlace();
        },
        destroy(): void {
            destroyed = true;
            observer.disconnect();
        },
    };
}
