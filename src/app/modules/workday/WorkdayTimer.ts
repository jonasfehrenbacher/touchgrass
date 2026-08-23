/**
 * Interprets a workday countdown as touchgrass timer state.
 */
import type { TimerStateConfig, TimerTierConfig } from "../../config";
import { CountdownTimer } from "../../../core/time/CountdownTimer";
import { Duration } from "../../../core/time/Duration";
import { Workday } from "./Workday";

/**
 * Countdown color tier while the timer counts down. Overtime is a separate
 * session state, not a timer tier: reaching zero is the timer's terminal
 * condition, not a state it keeps living in.
 */
export type TimerState = "working" | "ending";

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
        private readonly timerConfig: TimerStateConfig,
    ) {
        this.timer = new CountdownTimer(workday.duration, workday.startTime);
    }

    /**
     * Returns whether the workday has reached or passed its planned end. This is
     * the timer's terminal condition and the trigger to leave the timer state.
     */
    hasEnded(currentTime = new Date()): boolean {
        return this.getRemainingTime(currentTime).asMilliseconds() <= 0;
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
     * Returns the countdown color tier for the current timestamp. Only
     * meaningful while counting down; callers gate on {@link hasEnded} first.
     */
    getTimerState(currentTime = new Date()): TimerState {
        const remainingRatio = this.getRemainingRatio(currentTime);
        const tiers: Array<[TimerState, TimerTierConfig]> = [
            ["working", this.timerConfig.tiers.working],
            ["ending", this.timerConfig.tiers.ending],
        ];
        const matchingTier = tiers
            .filter(([, tier]) => {
                const minRemainingRatio = tier.minRemainingRatio ?? 0;

                return remainingRatio >= minRemainingRatio;
            })
            .sort(
                ([, leftTier], [, rightTier]) =>
                    (rightTier.minRemainingRatio ?? 0) - (leftTier.minRemainingRatio ?? 0),
            )[0];

        return matchingTier?.[0] ?? "ending";
    }
}
