/**
 * Defines an application-independent countdown timer.
 */
import { Duration } from "./Duration";

/**
 * Calculates countdown end time, remaining time, overtime, and remaining ratio.
 */
export class CountdownTimer {
    /**
     * Creates a countdown timer from a duration and optional start time.
     */
    constructor(
        private readonly duration: Duration,
        private readonly startTime = new Date(),
    ) {
        if (duration.asMilliseconds() <= 0) {
            throw new Error("CountdownTimer duration must be greater than zero.");
        }

        if (!this.isValidDate(startTime)) {
            throw new Error("CountdownTimer startTime must be a valid date.");
        }
    }

    /**
     * Returns the absolute timestamp when the countdown ends.
     */
    getEndTime(): Date {
        return new Date(this.startTime.getTime() + this.duration.asMilliseconds());
    }

    /**
     * Returns the non-negative time remaining until the countdown end.
     */
    getRemainingTime(currentTime = new Date()): Duration {
        const remainingMilliseconds = this.getEndTime().getTime() - currentTime.getTime();

        return Duration.milliseconds(Math.max(0, remainingMilliseconds));
    }

    /**
     * Returns the non-negative time elapsed after the countdown end.
     */
    getOvertime(currentTime = new Date()): Duration {
        const overtimeMilliseconds = currentTime.getTime() - this.getEndTime().getTime();

        return Duration.milliseconds(Math.max(0, overtimeMilliseconds));
    }

    /**
     * Returns remaining countdown time as a ratio between 0 and 1.
     */
    getRemainingRatio(currentTime = new Date()): number {
        const ratio =
            this.getRemainingTime(currentTime).asMilliseconds() / this.duration.asMilliseconds();

        return Math.min(1, Math.max(0, ratio));
    }

    private isValidDate(value: Date): boolean {
        return !Number.isNaN(value.getTime());
    }
}
