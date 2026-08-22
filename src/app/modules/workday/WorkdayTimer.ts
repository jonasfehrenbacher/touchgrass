/**
 * Interprets a workday countdown as touchgrass timer state.
 */
import type { TimerConfig, TimerStateConfig } from "../../config";
import { CountdownTimer } from "../../../core/time/CountdownTimer";
import { Duration } from "../../../core/time/Duration";
import { Workday } from "./Workday";

/**
 * Semantic workday timer state used by views and presentation code.
 */
export type TimerState = "working" | "ending" | "overtime";

/**
 * Calculates remaining time, overtime, and semantic timer state for a workday.
 */
export class WorkdayTimer {
    private readonly timer: CountdownTimer;

    /**
     * Creates a timer for a workday using configured state thresholds.
     */
    constructor(
        workday: Workday,
        private readonly timerConfig: TimerConfig,
    ) {
        this.timer = new CountdownTimer(workday.duration, workday.startTime);
    }

    /**
     * Returns the non-negative time remaining until the workday end.
     */
    getRemainingTime(currentTime = new Date()): Duration {
        return this.timer.getRemainingTime(currentTime);
    }

    /**
     * Returns the non-negative overtime after the workday end.
     */
    getOvertime(currentTime = new Date()): Duration {
        return this.timer.getOvertime(currentTime);
    }

    /**
     * Returns remaining workday time as a ratio between 0 and 1.
     */
    getRemainingRatio(currentTime = new Date()): number {
        return this.timer.getRemainingRatio(currentTime);
    }

    /**
     * Returns the semantic timer state for the current timestamp.
     */
    getTimerState(currentTime = new Date()): TimerState {
        if (this.getRemainingTime(currentTime).asMilliseconds() <= 0) {
            return "overtime";
        }

        const remainingRatio = this.getRemainingRatio(currentTime);
        const timedStates: Array<[TimerState, TimerStateConfig]> = [
            ["working", this.timerConfig.states.working],
            ["ending", this.timerConfig.states.ending],
        ];
        const matchingState = timedStates
            .filter(([, stateConfig]) => {
                const minRemainingRatio = stateConfig.minRemainingRatio ?? 0;

                return remainingRatio >= minRemainingRatio;
            })
            .sort(
                ([, leftConfig], [, rightConfig]) =>
                    (rightConfig.minRemainingRatio ?? 0) - (leftConfig.minRemainingRatio ?? 0),
            )[0];

        return matchingState?.[0] ?? "ending";
    }
}
