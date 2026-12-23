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
    private destroyed = false;

    async sync(
        renderState: WorkdaySessionRenderState,
        config: AppConfig,
        theme: ThemeConfig,
    ): Promise<void> {
        if (
            !config.system.display.mirrorTimerOnAllMonitors ||
            (renderState.status !== "running" && renderState.status !== "overtime")
        ) {
            await this.closeAll();
            return;
        }

        const payload = this.payload(renderState, config, theme);
        if (!payload) {
            await this.closeAll();
            return;
        }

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
            if (this.destroyed) {
                return;
            }

            const monitorKey = this.monitorKey(monitor);
            if (this.mirrors.has(monitorKey)) {
                continue;
            }

            const label = `${MIRROR_WINDOW_LABEL_PREFIX}-${index}`;
            const existing = await WebviewWindow.getByLabel(label);
            const mirror = existing ?? this.createWindow(label, monitor, payload);
            this.mirrors.set(monitorKey, { label, monitorKey, window: mirror });

            if (existing) {
                await this.applyChrome(existing, payload);
            } else {
                void mirror.once("tauri://created", () => {
                    void this.applyChrome(mirror, payload);
                    void this.emitStateTo(label, payload);
                });
                void mirror.once("tauri://error", (event) => {
                    void Logger.warn("window", "Failed to create timer mirror window.", {
                        label,
                        error: event.payload,
                    });
                });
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
        await Promise.all([...this.mirrors.values()].map((record) => this.close(record)));
        this.mirrors.clear();
    }

    private async close(record: MirrorWindowRecord): Promise<void> {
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
