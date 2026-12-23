import { getCurrentWindow, type Window } from "@tauri-apps/api/window";
import { Logger } from "../Logger";

export interface ClickableWindowDragOptions {
    onClick: () => void;
}

/**
 * Svelte action handle returned by {@link WindowDrag.clickable}.
 */
export interface ClickableWindowDragHandle {
    update(options: ClickableWindowDragOptions): void;
    destroy(): void;
}

const DRAG_THRESHOLD_PIXELS = 4;

function isTauriAvailable(): boolean {
    return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

/**
 * Svelte actions for frameless-window dragging behavior.
 *
 * Static `data-tauri-drag-region` is enough for plain panels, but native
 * controls such as buttons keep their click semantics and need explicit
 * click-vs-drag handling.
 */
export class WindowDrag {
    static clickable(
        node: HTMLElement,
        options: ClickableWindowDragOptions,
    ): ClickableWindowDragHandle {
        return new ClickableWindowDrag(node, options);
    }
}

class ClickableWindowDrag implements ClickableWindowDragHandle {
    private options: ClickableWindowDragOptions;
    private dragStart: { x: number; y: number; pointerId: number } | null = null;
    private nativeDragStarted = false;
    private readonly appWindow: Window | null = isTauriAvailable()
        ? getCurrentWindow()
        : null;

    constructor(
        private readonly node: HTMLElement,
        options: ClickableWindowDragOptions,
    ) {
        this.options = options;
        node.addEventListener("pointerdown", this.startPointerGesture);
        node.addEventListener("pointermove", this.updatePointerGesture);
        node.addEventListener("pointerup", this.endPointerGesture);
        node.addEventListener("pointercancel", this.endPointerGesture);
        node.addEventListener("click", this.handleClick);
    }

    update(options: ClickableWindowDragOptions): void {
        this.options = options;
    }

    destroy(): void {
        this.node.removeEventListener("pointerdown", this.startPointerGesture);
        this.node.removeEventListener("pointermove", this.updatePointerGesture);
        this.node.removeEventListener("pointerup", this.endPointerGesture);
        this.node.removeEventListener("pointercancel", this.endPointerGesture);
        this.node.removeEventListener("click", this.handleClick);
    }

    private readonly startPointerGesture = (event: PointerEvent): void => {
        if (event.button !== 0) {
            return;
        }

        this.node.setPointerCapture(event.pointerId);
        this.dragStart = { x: event.clientX, y: event.clientY, pointerId: event.pointerId };
        this.nativeDragStarted = false;
    };

    private readonly updatePointerGesture = (event: PointerEvent): void => {
        if (!this.dragStart || this.nativeDragStarted || !this.appWindow) {
            return;
        }

        const deltaX = event.clientX - this.dragStart.x;
        const deltaY = event.clientY - this.dragStart.y;
        const distance = Math.hypot(deltaX, deltaY);

        if (distance < DRAG_THRESHOLD_PIXELS) {
            return;
        }

        this.nativeDragStarted = true;
        void this.appWindow.startDragging().catch((error) => {
            this.nativeDragStarted = false;
            void Logger.warn("window", "Failed to start window drag.", error);
        });
    };

    private readonly endPointerGesture = (): void => {
        if (this.dragStart && this.node.hasPointerCapture(this.dragStart.pointerId)) {
            this.node.releasePointerCapture(this.dragStart.pointerId);
        }

        this.dragStart = null;
    };

    private readonly handleClick = (event: MouseEvent): void => {
        // Keyboard and assistive-technology clicks do not belong to a prior drag.
        if (event.detail > 0 && this.nativeDragStarted) {
            this.nativeDragStarted = false;
            event.preventDefault();
            event.stopImmediatePropagation();
            return;
        }

        this.options.onClick();
    };

}
