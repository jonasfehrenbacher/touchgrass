/**
 * Interprets a workday countdown as touchgrass timer state.
 */
import type { TimerStateConfig, TimerTierConfig } from "../../config";
import { CountdownTimer } from "../../../core/time/CountdownTimer";
import { Duration } from "../../../core/time/Duration";
import { Workday } from "./Workday";

export type CountdownPhase = "working" | "ending";

/**
 * Calculates remaining time, overtime, and semantic timer state for a workday.
 */
export class WorkdayTimer {
    private readonly timer: CountdownTimer;
    private readonly startTime: Date;

    /**
     * Creates a timer for a workday using configured state thresholds.
     */
    constructor(
        workday: Workday,
        private readonly timerConfig: TimerStateConfig,
    ) {
        this.startTime = workday.startTime;
        this.timer = new CountdownTimer(workday.duration, workday.startTime);
    }

    /**
     * Returns whether the selected workday start time has been reached.
     */
    hasStarted(currentTime = new Date()): boolean {
        return this.getTimeUntilStart(currentTime).asMilliseconds() <= 0;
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
     * Returns the non-negative time until the selected workday start.
     */
    getTimeUntilStart(currentTime = new Date()): Duration {
        return Duration.milliseconds(Math.max(0, this.startTime.getTime() - currentTime.getTime()));
    }

    /**
     * Returns remaining workday time as a ratio between 0 and 1.
     */
    getRemainingRatio(currentTime = new Date()): number {
        return this.timer.getRemainingRatio(currentTime);
    }

    /**
     * The highest configured threshold marks working time. Lower tiers can
     * change the countdown color independently within the ending phase.
     */
    getCountdownState(currentTime = new Date()): { phase: CountdownPhase; tier: TimerTierConfig } {
        const remainingRatio = this.getRemainingRatio(currentTime);
        const byThresholdDesc = [...this.timerConfig.tiers].sort(
            (left, right) => (right.minRemainingRatio ?? 0) - (left.minRemainingRatio ?? 0),
        );
        const matchingTier = byThresholdDesc.find(
            (tier) => remainingRatio >= (tier.minRemainingRatio ?? 0),
        );

        return {
            phase: matchingTier === byThresholdDesc[0] ? "working" : "ending",
            tier: matchingTier ?? byThresholdDesc[byThresholdDesc.length - 1],
        };
    }
}
