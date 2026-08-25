import { availableMonitors, currentMonitor, LogicalPosition, LogicalSize, type Monitor } from "@tauri-apps/api/window";
import { WebviewWindow } from "@tauri-apps/api/webviewWindow";
import type { AppConfig, GrassBorderEdge, GrassBorderGenerationPattern, ThemeConfig } from "../config";
import { Logger } from "../Logger";
import type { WorkdaySessionRenderState } from "../modules/workday";

export const GRASS_BORDER_WINDOW_QUERY = "touchgrass_window";
export const GRASS_BORDER_WINDOW_VALUE = "grass_border";
export const GRASS_BORDER_STATE_EVENT = "touchgrass-grass-border-state";

export interface GrassBorderState {
    progressRatio: number;
    borders: GrassBorderEdge[];
    iconColor: string;
    iconSize: number;
    maxIcons: number;
    generationPattern: GrassBorderGenerationPattern;
    generationSeed: number;
    fadeIn: boolean;
    fadeInDurationMs: number;
    alwaysOnTop: boolean;
}

interface GrassBorderWindowRecord {
    label: string;
    monitorKey: string;
    window: WebviewWindow;
}

interface TargetMonitor {
    monitor: Monitor;
    index: number;
}

const GRASS_BORDER_WINDOW_LABEL_PREFIX = "touchgrass-grass";

/**
 * Manages transparent click-through windows that draw grass on screen borders.
 * The main window owns workday state and only sends view-ready progress updates.
 */
export class GrassBorderCoordinator {
    private readonly windows = new Map<string, GrassBorderWindowRecord>();
    private destroyed = false;

    async sync(
        renderState: WorkdaySessionRenderState,
        config: AppConfig,
        timerTheme: ThemeConfig,
    ): Promise<void> {
        const payload = this.payload(renderState, config, timerTheme);

        if (!payload) {
            await this.closeAll();
            return;
        }

        await this.ensureWindows(config, payload);
        await this.emitState(payload);
    }

    async destroy(): Promise<void> {
        this.destroyed = true;
        await this.closeAll();
    }

    private payload(
        renderState: WorkdaySessionRenderState,
        config: AppConfig,
        timerTheme: ThemeConfig,
    ): GrassBorderState | null {
        const grassBorder = config.state.timer.grassBorder;

        const progressRatio = this.progressRatio(renderState, grassBorder);

        if (!grassBorder.enabled || progressRatio === null) {
            return null;
        }

        return {
            progressRatio,
            borders: grassBorder.borders,
            iconColor: timerTheme.primaryColor,
            iconSize: grassBorder.iconSize,
            maxIcons: grassBorder.maxIcons,
            generationPattern: grassBorder.generationPattern,
            generationSeed: renderState.timerGenerationSeed,
            fadeIn: grassBorder.fadeIn,
            fadeInDurationMs: grassBorder.fadeInDurationMs,
            alwaysOnTop: renderState.status === "overtime"
                ? config.state.overtime.alwaysOnTop
                : config.state.timer.alwaysOnTop,
        };
    }

    private progressRatio(
        renderState: WorkdaySessionRenderState,
        grassBorder: AppConfig["state"]["timer"]["grassBorder"],
    ): number | null {
        if (renderState.status !== "running" && renderState.status !== "overtime") {
            return null;
        }

        if (grassBorder.growthState === "timer") {
            return renderState.timerProgressRatio;
        }

        if (renderState.status !== "overtime") {
            return null;
        }

        if (grassBorder.overtimeGrowthDurationSeconds <= 0) {
            return 0;
        }

        return Math.min(
            1,
            Math.max(0, renderState.timerOvertimeSeconds / grassBorder.overtimeGrowthDurationSeconds),
        );
    }

    private async ensureWindows(config: AppConfig, payload: GrassBorderState): Promise<void> {
        const targetMonitors = await this.targetMonitors(config);

        if (targetMonitors.length === 0) {
            await this.closeAll();
            return;
        }

        const targetKeys = new Set(targetMonitors.map(({ monitor }) => this.monitorKey(monitor)));

        for (const [monitorKey, record] of this.windows) {
            if (!targetKeys.has(monitorKey)) {
                await this.close(record);
                this.windows.delete(monitorKey);
            }
        }

        for (const target of targetMonitors) {
            if (this.destroyed) {
                return;
            }

            const monitorKey = this.monitorKey(target.monitor);
            const label = `${GRASS_BORDER_WINDOW_LABEL_PREFIX}-${target.index}`;
            const existingRecord = this.windows.get(monitorKey);

            if (existingRecord) {
                const applied = await this.applyWindowState(
                    existingRecord.window,
                    target.monitor,
                    payload,
                );
                if (!applied) {
                    this.windows.delete(monitorKey);
                }
                continue;
            }

            const existing = await WebviewWindow.getByLabel(label);
            const window = existing ?? this.createWindow(label, target.monitor, payload);
            this.windows.set(monitorKey, { label, monitorKey, window });

            if (existing) {
                const applied = await this.applyWindowState(existing, target.monitor, payload);
                if (!applied) {
                    this.windows.delete(monitorKey);
                }
            } else {
                void window.once("tauri://created", () => {
                    void this.applyWindowState(window, target.monitor, payload)
                        .then((applied) => {
                            if (!applied) {
                                this.windows.delete(monitorKey);
                                return;
                            }

                            void this.emitStateTo(label, payload);
                        });
                });
                void window.once("tauri://error", (event) => {
                    void Logger.warn("window", "Failed to create grass border window.", {
                        label,
                        error: event.payload,
                    });
                });
            }
        }
    }

    private async targetMonitors(config: AppConfig): Promise<TargetMonitor[]> {
        if (config.state.timer.grassBorder.monitors === "all") {
            return (await availableMonitors()).map((monitor, index) => ({ monitor, index }));
        }

        const monitor = await currentMonitor();
        return monitor ? [{ monitor, index: 0 }] : [];
    }

    private createWindow(label: string, monitor: Monitor, payload: GrassBorderState): WebviewWindow {
        const bounds = this.logicalWorkArea(monitor);

        return new WebviewWindow(label, {
            url: this.grassBorderUrl(),
            title: "touchgrass grass border",
            x: bounds.x,
            y: bounds.y,
            width: 1,
            height: 1,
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

    private async applyWindowState(
        window: WebviewWindow,
        monitor: Monitor,
        payload: GrassBorderState,
    ): Promise<boolean> {
        const bounds = this.logicalWorkArea(monitor);

        try {
            await window.setIgnoreCursorEvents(true);
        } catch (error) {
            void Logger.warn("window", "Failed to make grass border window click-through.", error);
            await this.closeWindowAfterClickThroughFailure(window);
            return false;
        }

        try {
            await window.setMinSize(new LogicalSize(1, 1));
            await window.setSize(new LogicalSize(bounds.width, bounds.height));
            await window.setPosition(new LogicalPosition(bounds.x, bounds.y));
            await window.setAlwaysOnTop(payload.alwaysOnTop);
            await window.setSkipTaskbar(true);
        } catch (error) {
            void Logger.warn("window", "Failed to apply grass border window state.", error);
        }

        return true;
    }

    private async emitState(payload: GrassBorderState): Promise<void> {
        await Promise.all(
            [...this.windows.values()].map((record) => this.emitStateTo(record.label, payload)),
        );
    }

    private async emitStateTo(label: string, payload: GrassBorderState): Promise<void> {
        try {
            await WebviewWindow.getCurrent().emitTo(label, GRASS_BORDER_STATE_EVENT, payload);
        } catch (error) {
            void Logger.warn("window", "Failed to update grass border window.", { label, error });
        }
    }

    private async closeAll(): Promise<void> {
        await Promise.all([...this.windows.values()].map((record) => this.close(record)));
        this.windows.clear();
    }

    private async close(record: GrassBorderWindowRecord): Promise<void> {
        try {
            await record.window.close();
        } catch (error) {
            void Logger.warn("window", "Failed to close grass border window.", {
                label: record.label,
                error,
            });
        }
    }

    private async closeWindowAfterClickThroughFailure(window: WebviewWindow): Promise<void> {
        try {
            await window.close();
        } catch (error) {
            void Logger.warn("window", "Failed to close blocking grass border window.", error);
        }
    }

    private logicalWorkArea(monitor: Monitor): { x: number; y: number; width: number; height: number } {
        const scale = monitor.scaleFactor;

        return {
            x: Math.round(monitor.workArea.position.x / scale),
            y: Math.round(monitor.workArea.position.y / scale),
            width: Math.round(monitor.workArea.size.width / scale),
            height: Math.round(monitor.workArea.size.height / scale),
        };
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

    private grassBorderUrl(): string {
        const url = new URL(window.location.href);
        url.searchParams.set(GRASS_BORDER_WINDOW_QUERY, GRASS_BORDER_WINDOW_VALUE);
        return url.toString();
    }
}
