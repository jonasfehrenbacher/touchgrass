import { availableMonitors, currentMonitor, LogicalSize, type Monitor } from "@tauri-apps/api/window";
import { WebviewWindow } from "@tauri-apps/api/webviewWindow";
import type { AppConfig, ThemeConfig } from "../config";
import { Logger } from "../Logger";
import type { WorkdaySessionRenderState } from "../modules/workday";

export const TIMER_MIRROR_WINDOW_QUERY = "touchgrass_window";
export const TIMER_MIRROR_WINDOW_VALUE = "timer_mirror";
export const TIMER_MIRROR_STATE_EVENT = "touchgrass-timer-mirror-state";

export interface TimerMirrorState {
    status: "running" | "overtime";
    phase: WorkdaySessionRenderState["timerPhase"];
    showPhaseLabel: boolean;
    language: AppConfig["language"];
    displayValue: string;
    textColor: string;
    backgroundColor: string;
    theme: ThemeConfig;
    overlayPosition: string;
    alwaysOnTop: boolean;
    milkyGlass: boolean;
}

interface MirrorWindowRecord {
    label: string;
    monitorKey: string;
    window: WebviewWindow;
    ready: Promise<boolean>;
}

const MIRROR_WINDOW_LABEL_PREFIX = "touchgrass-mirror";
const INITIAL_WIDTH = 180;
const INITIAL_HEIGHT = 40;
const INITIAL_EDGE_MARGIN = 16;

/**
 * Manages read-only timer overlay windows on monitors that do not host the main
 * app window. Workday state remains owned by the main window.
 */
export class TimerMirrorCoordinator {
    private readonly mirrors = new Map<string, MirrorWindowRecord>();
    private visible = true;
    private closing: Promise<void> | null = null;
    private destroyed = false;

    async sync(
        renderState: WorkdaySessionRenderState,
        config: AppConfig,
        theme: ThemeConfig,
        visible: boolean,
    ): Promise<void> {
        const payload = visible && config.system.display.mirrorTimerOnAllMonitors
            ? this.payload(renderState, config, theme)
            : null;
        this.visible = payload !== null;
        if (!payload) {
            await this.closeAll();
            return;
        }

        await this.closing;
        await this.ensureMirrorWindows(payload);
        await this.emitState(payload);
    }

    async destroy(): Promise<void> {
        this.destroyed = true;
        await this.closeAll();
    }

    private payload(
        renderState: WorkdaySessionRenderState,
        config: AppConfig,
        theme: ThemeConfig,
    ): TimerMirrorState | null {
        if (renderState.status === "overtime") {
            return {
                status: "overtime",
                phase: renderState.timerPhase,
                showPhaseLabel: config.state.timer.showPhaseLabel,
                language: config.language,
                displayValue: renderState.timerDisplayValue,
                textColor: renderState.timerTextColor,
                backgroundColor: renderState.timerBackgroundColor,
                theme,
                overlayPosition: config.state.overtime.position,
                alwaysOnTop: config.state.overtime.alwaysOnTop,
                milkyGlass: config.state.overtime.milkyGlass,
            };
        }

        if (renderState.status === "running") {
            return {
                status: "running",
                phase: renderState.timerPhase,
                showPhaseLabel: config.state.timer.showPhaseLabel,
                language: config.language,
                displayValue: renderState.timerDisplayValue,
                textColor: renderState.timerTextColor,
                backgroundColor: renderState.timerBackgroundColor,
                theme,
                overlayPosition: config.state.timer.position,
                alwaysOnTop: config.state.timer.alwaysOnTop,
                milkyGlass: config.state.timer.milkyGlass,
            };
        }

        return null;
    }

    private async ensureMirrorWindows(payload: TimerMirrorState): Promise<void> {
        const mainMonitor = await currentMonitor();
        const monitors = await availableMonitors();

        if (!mainMonitor || monitors.length <= 1) {
            await this.closeAll();
            return;
        }

        const mainMonitorKey = this.monitorKey(mainMonitor);
        const targetMonitors = monitors
            .map((monitor, index) => ({ monitor, index }))
            .filter(({ monitor }) => this.monitorKey(monitor) !== mainMonitorKey);
        const targetKeys = new Set(targetMonitors.map(({ monitor }) => this.monitorKey(monitor)));

        for (const [monitorKey, record] of this.mirrors) {
            if (!targetKeys.has(monitorKey)) {
                await this.close(record);
                this.mirrors.delete(monitorKey);
            }
        }

        for (const { monitor, index } of targetMonitors) {
            if (this.destroyed || !this.visible) {
                return;
            }

            const monitorKey = this.monitorKey(monitor);
            if (this.mirrors.has(monitorKey)) {
                continue;
            }

            const label = `${MIRROR_WINDOW_LABEL_PREFIX}-${index}`;
            const existing = await WebviewWindow.getByLabel(label);
            if (this.destroyed || !this.visible) return;
            if (this.mirrors.has(monitorKey)) continue;
            const mirror = existing ?? this.createWindow(label, monitor, payload);
            const ready = existing ? Promise.resolve(true) : new Promise<boolean>((resolve) => {
                void mirror.once("tauri://created", () => resolve(true));
                void mirror.once("tauri://error", (event) => {
                    void Logger.warn("window", "Failed to create timer mirror window.", {
                        label,
                        error: event.payload,
                    });
                    resolve(false);
                });
            });
            const record = { label, monitorKey, window: mirror, ready };
            this.mirrors.set(monitorKey, record);

            if (await ready && this.mirrors.get(monitorKey) === record) {
                await this.applyChrome(mirror, payload);
            }
        }
    }

    private createWindow(label: string, monitor: Monitor, payload: TimerMirrorState): WebviewWindow {
        const scale = monitor.scaleFactor;
        const x = Math.round(monitor.workArea.position.x / scale + INITIAL_EDGE_MARGIN);
        const y = Math.round(monitor.workArea.position.y / scale + INITIAL_EDGE_MARGIN);

        return new WebviewWindow(label, {
            url: this.mirrorUrl(),
            title: "touchgrass timer",
            x,
            y,
            width: INITIAL_WIDTH,
            height: INITIAL_HEIGHT,
            minWidth: 1,
            minHeight: 1,
            resizable: false,
            transparent: true,
            decorations: false,
            shadow: false,
            skipTaskbar: true,
            alwaysOnTop: payload.alwaysOnTop,
            focus: false,
            focusable: false,
        });
    }

    private async applyChrome(window: WebviewWindow, payload: TimerMirrorState): Promise<void> {
        try {
            await window.setMinSize(new LogicalSize(1, 1));
            await window.setAlwaysOnTop(payload.alwaysOnTop);
            await window.setSkipTaskbar(true);
        } catch (error) {
            void Logger.warn("window", "Failed to apply timer mirror chrome.", error);
        }
    }

    private async emitState(payload: TimerMirrorState): Promise<void> {
        await Promise.all(
            [...this.mirrors.values()].map((record) => this.emitStateTo(record.label, payload)),
        );
    }

    private async emitStateTo(label: string, payload: TimerMirrorState): Promise<void> {
        try {
            await WebviewWindow.getCurrent().emitTo(label, TIMER_MIRROR_STATE_EVENT, payload);
        } catch (error) {
            void Logger.warn("window", "Failed to update timer mirror window.", { label, error });
        }
    }

    private async closeAll(): Promise<void> {
        if (this.closing) return this.closing;
        if (this.mirrors.size === 0) return;

        const mirrors = [...this.mirrors.values()];
        this.mirrors.clear();
        this.closing = Promise.all(mirrors.map((record) => this.close(record))).then(() => {
            this.closing = null;
        });
        await this.closing;
    }

    private async close(record: MirrorWindowRecord): Promise<void> {
        // A hide request can arrive while a mirror window is being created.
        if (!(await record.ready)) return;
        try {
            await record.window.close();
        } catch (error) {
            void Logger.warn("window", "Failed to close timer mirror window.", {
                label: record.label,
                error,
            });
        }
    }

    private monitorKey(monitor: Monitor): string {
        return [
            monitor.position.x,
            monitor.position.y,
            monitor.size.width,
            monitor.size.height,
            monitor.scaleFactor,
        ].join(":");
    }

    private mirrorUrl(): string {
        const url = new URL(window.location.href);
        url.searchParams.set(TIMER_MIRROR_WINDOW_QUERY, TIMER_MIRROR_WINDOW_VALUE);
        return url.toString();
    }
}
