import { invoke } from "@tauri-apps/api/core";
import { availableMonitors, currentMonitor, LogicalSize, type Monitor } from "@tauri-apps/api/window";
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
    private syncQueue = Promise.resolve();
    private destroyed = false;

    sync(
        renderState: WorkdaySessionRenderState,
        config: AppConfig,
        timerTheme: ThemeConfig,
    ): Promise<void> {
        const payload = this.payload(renderState, config, timerTheme);

        // Timer updates can arrive while a native window is still being created.
        this.syncQueue = this.syncQueue.then(async () => {
            if (this.destroyed) {
                return;
            }
            if (!payload) {
                await this.closeAll();
                return;
            }

            await this.ensureWindows(config, payload);
            await this.emitState(payload);
        }).catch((error) => {
            void Logger.warn("window", "Failed to sync grass border windows.", error);
        });

        return this.syncQueue;
    }

    async destroy(): Promise<void> {
        this.destroyed = true;
        await this.syncQueue;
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
            let record = this.windows.get(monitorKey);

            if (!record) {
                const existing = await WebviewWindow.getByLabel(label);
                const window = existing ?? await this.createWindow(label, payload).catch((error) => {
                    void Logger.warn("window", "Failed to create grass border window.", { label, error });
                    return null;
                });
                if (!window) {
                    continue;
                }

                record = { label, monitorKey, window };
                this.windows.set(monitorKey, record);
            }

            const applied = await this.applyWindowState(record.window, target.monitor, payload);
            if (!applied) {
                this.windows.delete(monitorKey);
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

    private async createWindow(label: string, payload: GrassBorderState): Promise<WebviewWindow> {
        // Keep the window small until it is click-through.
        const window = new WebviewWindow(label, {
            url: this.grassBorderUrl(),
            title: "touchgrass grass border",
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

        await new Promise<void>((resolve, reject) => {
            void window.once("tauri://created", () => resolve()).catch(reject);
            void window.once("tauri://error", (event) => reject(event.payload)).catch(reject);
        });
        return window;
    }

    private async applyWindowState(
        window: WebviewWindow,
        monitor: Monitor,
        payload: GrassBorderState,
    ): Promise<boolean> {
        try {
            await invoke("make_grass_window_click_through", { label: window.label });
        } catch (error) {
            void Logger.warn("window", "Failed to make grass border window click-through.", error);
            await this.closeWindowAfterClickThroughFailure(window);
            return false;
        }

        try {
            await window.setMinSize(new LogicalSize(1, 1));
            await window.setPosition(monitor.position);
            await window.setSize(monitor.size);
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
