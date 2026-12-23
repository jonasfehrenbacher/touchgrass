/**
 * Svelte action that presents the frameless window for the view it's applied to.
 *
 * The element it's attached to is the "content" the window is sized to (a panel
 * card, or the timer pill), so the transparent window hugs what's visible with
 * no deliberate dead-zone margin. It also sets the window chrome for the
 * presentation:
 *
 * - `panel`   — setup / end-of-day: shown in the taskbar.
 * - `overlay` — timer / overtime: no taskbar.
 *
 * Placement (`position`) and whether the window floats above others
 * (`alwaysOnTop`) are both per-presentation, so each state decides independently.
 * `milkyGlass` requests platform-native blur/acrylic/vibrancy where supported.
 *
 * Re-fits on content size changes and applies placement on entry. An overlay
 * whose width can change may also opt into placement on resize.
 * No-op outside Tauri so plain-browser dev keeps working.
 */
import { invoke } from '@tauri-apps/api/core';
import {
    currentMonitor,
    Effect,
    EffectState,
    getCurrentWindow,
    LogicalSize,
    PhysicalPosition,
} from '@tauri-apps/api/window';
import { Logger } from '../Logger';

export type WindowPresentation =
    | { mode: 'panel'; position: string; alwaysOnTop: boolean; milkyGlass?: boolean }
    | { mode: 'overlay'; position: string; alwaysOnTop: boolean; milkyGlass?: boolean; repositionOnResize?: boolean };

/** Gap kept between the window and the screen edge, in logical pixels. */
const EDGE_MARGIN = 16;

export class WindowPresenter {
    private static readonly dialogFits = new WeakMap<HTMLDialogElement, Promise<void>>();
    private static trayRecoveryEntry = false;
    private static active: WindowPresenter | null = null;

    private destroyed = false;
    private current: WindowPresentation;
    private sizeAndPlaceTask: Promise<void> | null = null;
    private sizeAndPlaceQueued = false;
    private queuedPlacement = false;
    private readonly appWindow = getCurrentWindow();
    private readonly observer: ResizeObserver;

    private constructor(
        private readonly node: HTMLElement,
        presentation: WindowPresentation,
    ) {
        WindowPresenter.active = this;
        this.current = presentation;
        const observer = new ResizeObserver(() => {
            const reposition = this.current.mode === 'overlay' && this.current.repositionOnResize === true;
            void this.requestSizeAndPlace(reposition);
        });
        this.observer = observer;

        const initialFit = (async () => {
            // Some Linux WMs / WebKitGTK impose a minimum window size that keeps the
            // window larger than small content (e.g. the timer pill). Relax it so the
            // window can hug the content on every state.
            try {
                await this.appWindow.setMinSize(new LogicalSize(1, 1));
                await invoke('relax_current_window_min_size');
            } catch (error) {
                void Logger.warn('window', 'Failed to relax minimum window size.', error);
            }

            await this.applyChrome();
            await this.requestSizeAndPlace(true);
            if (!this.destroyed) observer.observe(node);
        })();

        const dialog = node.closest('dialog');
        if (dialog) WindowPresenter.dialogFits.set(dialog, initialFit);
    }

    static present(
        node: HTMLElement,
        presentation: WindowPresentation,
    ): WindowPresenter | undefined {
        if (!WindowPresenter.isTauriAvailable()) {
            return;
        }
        return new WindowPresenter(node, presentation);
    }

    static async showDialog(dialog: HTMLDialogElement): Promise<void> {
        // The closed dialog can be measured while the native window expands.
        await WindowPresenter.dialogFits.get(dialog);
        if (dialog.isConnected && !dialog.open) dialog.showModal();
    }

    /** Keeps the minimized timer reachable if the system tray disappears. */
    static setTrayRecoveryEntry(visible: boolean, timerOverlay: boolean): Promise<void> {
        this.trayRecoveryEntry = visible;
        return getCurrentWindow().setSkipTaskbar(timerOverlay && !visible);
    }

    static async refitAfterTrayRestore(): Promise<void> {
        const presenter = this.active;
        if (!presenter) return;
        await presenter.applyChrome();
        await presenter.requestSizeAndPlace(true);
    }

    update(next: WindowPresentation): void {
        if (
            this.current.mode === next.mode &&
            this.current.position === next.position &&
            this.current.alwaysOnTop === next.alwaysOnTop &&
            this.current.milkyGlass === next.milkyGlass
        ) {
            return;
        }

        this.current = next;
        void this.applyChrome();
        this.requestSizeAndPlace(true);
    }

    destroy(): void {
        this.destroyed = true;
        this.observer.disconnect();
        if (WindowPresenter.active === this) WindowPresenter.active = null;
    }

    private async applyChrome(): Promise<void> {
        if (this.destroyed) return;

        try {
            await this.appWindow.setAlwaysOnTop(this.current.alwaysOnTop);
            if (this.destroyed) return;
            await this.appWindow.setSkipTaskbar(this.current.mode === 'overlay' && !WindowPresenter.trayRecoveryEntry);
            if (this.destroyed) return;
            await this.applyMilkyGlassEffect();
        } catch (error) {
            void Logger.warn('window', 'Failed to apply window chrome.', error);
        }
    }

    private async applyMilkyGlassEffect(): Promise<void> {
        if (!this.current.milkyGlass) {
            await this.appWindow.clearEffects();
            return;
        }

        await this.appWindow.setEffects({
            effects: this.nativeGlassEffects(),
            state: EffectState.Active,
            radius: this.current.mode === 'overlay' ? 999 : 12,
        });
    }

    private nativeGlassEffects(): Effect[] {
        const platform = navigator.platform.toLowerCase();
        const userAgent = navigator.userAgent.toLowerCase();

        if (platform.includes('mac') || userAgent.includes('mac os')) {
            return [Effect.HudWindow];
        }

        if (platform.includes('win') || userAgent.includes('windows')) {
            return [Effect.Acrylic, Effect.Blur];
        }

        return [Effect.Blur];
    }

    private requestSizeAndPlace(placeWindow: boolean): Promise<void> {
        if (this.sizeAndPlaceTask) {
            this.sizeAndPlaceQueued = true;
            this.queuedPlacement = this.queuedPlacement || placeWindow;
            return this.sizeAndPlaceTask;
        }

        this.sizeAndPlaceTask = this.applySizeAndPlace(placeWindow);
        return this.sizeAndPlaceTask;
    }

    private async applySizeAndPlace(placeWindow: boolean): Promise<void> {
        if (this.destroyed) return;

        let shouldPlaceWindow = placeWindow;

        try {
            do {
                this.sizeAndPlaceQueued = false;
                this.queuedPlacement = false;
                await this.applyLatestSizeAndPlace(shouldPlaceWindow);
                shouldPlaceWindow = this.queuedPlacement;
            } while (this.sizeAndPlaceQueued && !this.destroyed);
        } finally {
            this.sizeAndPlaceTask = null;
        }
    }

    private async applyLatestSizeAndPlace(placeWindow: boolean): Promise<void> {
        if (this.destroyed) return;

        const rect = this.node.getBoundingClientRect();

        if (rect.width < 1 || rect.height < 1) {
            return;
        }

        const width = Math.ceil(rect.width);
        const height = Math.ceil(rect.height);

        void Logger.debug('window', 'Fitting window to content.', {
            mode: this.current.mode,
            width,
            height,
        });

        try {
            if (this.destroyed) return;
            await this.appWindow.setSize(new LogicalSize(width, height));
            if (!placeWindow || this.destroyed) return;
            await this.placeAt(width, height, this.current.position);
            await this.placeAfterResizeSettles(width, height, this.current.position);
        } catch (error) {
            void Logger.warn('window', 'Failed to size or place window.', error);
        }
    }

    private async placeAfterResizeSettles(width: number, height: number, position: string): Promise<void> {
        await new Promise((resolve) => window.setTimeout(resolve, 50));

        if (this.destroyed || this.current.position !== position) {
            return;
        }

        // A window manager can leave the webview at the pill size after the first
        // resize request. Retry before revealing the dialog in that viewport.
        if (this.node.closest('dialog:not([open])') && (window.innerWidth < width || window.innerHeight < height)) {
            await this.appWindow.setSize(new LogicalSize(width, height));
            await new Promise((resolve) => window.setTimeout(resolve, 50));
            if (this.destroyed || this.current.position !== position) return;
        }

        await this.placeAt(width, height, position);
    }

    private async placeAt(logicalWidth: number, logicalHeight: number, position: string): Promise<void> {
        const monitor = await currentMonitor();

        if (!monitor || this.destroyed) {
            return;
        }

        const scale = monitor.scaleFactor;
        const width = Math.ceil(logicalWidth * scale);
        const height = Math.ceil(logicalHeight * scale);
        const margin = Math.round(EDGE_MARGIN * scale);

        const bounds = monitor.workArea;
        const left = bounds.position.x + margin;
        const right = bounds.position.x + bounds.size.width - width - margin;
        const centerX = bounds.position.x + Math.round((bounds.size.width - width) / 2);
        const top = bounds.position.y + margin;
        const bottom = bounds.position.y + bounds.size.height - height - margin;
        const centerY = bounds.position.y + Math.round((bounds.size.height - height) / 2);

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
        await this.appWindow.setPosition(new PhysicalPosition(x, y));
    }

    private static isTauriAvailable(): boolean {
        return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
    }
}
