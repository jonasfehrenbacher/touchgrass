import { invoke } from "@tauri-apps/api/core";
import type { AppTranslations } from "../i18n/translations";
import { Logger } from "../Logger";
import type { WorkdaySessionRenderState } from "../modules/workday";

export const TRAY_ACTION_EVENT = "touchgrass-tray-action";
export type TrayAction = "visibility" | "finish";

export function supportsSystemTray(): boolean {
    const agent = navigator.userAgent;
    return /Windows|Linux/.test(agent) && !/Android/.test(agent);
}

export function isTimerOverlay(status: string | null): boolean {
    return status === "running" || status === "waitingForStart" || status === "overtime";
}

interface TrayView {
    summary: string;
    visibilityLabel: string;
    finishLabel: string;
    canFinish: boolean;
}

/** Publishes the existing session display values to the native menu. */
export class TrayMenu {
    private requestedView: string | null = null;
    private pending = Promise.resolve();
    private unavailable = false;

    sync(
        state: WorkdaySessionRenderState | null,
        labels: AppTranslations,
        minimized: boolean,
        errorTitle?: string,
    ): void {
        const view = state ? this.view(state, labels, minimized, errorTitle) : null;
        const key = view ? JSON.stringify(view) : null;
        if (key === this.requestedView) return;
        this.requestedView = key;

        this.pending = this.pending.then(async () => {
            if (!view) this.unavailable = false;
            if (view && (this.unavailable || key !== this.requestedView)) return;
            try {
                await invoke("sync_tray", { view });
            } catch (error) {
                this.unavailable = !!view;
                void Logger.warn("tray", "Could not update the system tray.", error);
            }
        });
    }

    private view(
        state: WorkdaySessionRenderState,
        labels: AppTranslations,
        minimized: boolean,
        errorTitle?: string,
    ): TrayView {
        const hasWorkday = state.status !== "setup" && state.status !== "closed";
        const canHide = !errorTitle && isTimerOverlay(state.status);
        return {
            summary: errorTitle ?? this.summary(state, labels),
            visibilityLabel: canHide ? (minimized ? labels.tray.showTimer : labels.tray.hideTimer) : labels.tray.showApp,
            finishLabel: `${labels.endOfDay.finishButton}…`,
            canFinish: !errorTitle && hasWorkday,
        };
    }

    private summary(state: WorkdaySessionRenderState, labels: AppTranslations): string {
        if (state.status === "setup" || state.status === "closed") return labels.tray.idle;
        if (state.status === "waitingForStart" || state.endOfDayIsBeforeStart) {
            return `${labels.waitingForStart.waiting} · ${state.waitingCountdownDisplayValue}`;
        }
        if (state.status === "endOfDayPrompt" && !state.endOfDayIsEarly) return labels.endOfDay.eyebrow;
        if (state.status === "overtime") return `${labels.timer.overtime} · ${state.timerDisplayValue}`;
        const remaining = labels.tray.remaining.replace("{time}", state.timerDisplayValue);
        return `${labels.timer[state.timerPhase]} · ${remaining}`;
    }
}
