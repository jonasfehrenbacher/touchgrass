/**
 * Defines the workday domain model and its persisted data shape.
 */
import { CountdownTimer } from "../../../core/time/CountdownTimer";
import { Duration } from "../../../core/time/Duration";

/**
 * Serializable workday state stored for restart recovery.
 */
export interface WorkdayData {
    /**
     * ISO timestamp for when the workday starts.
     */
    start_time: string;

    /**
     * Planned workday duration in seconds.
     */
    duration: number;

    /**
     * ISO timestamp for when the workday ends.
     */
    end_time: string;

    /**
     * Whether this data represents an active workday.
     */
    active: boolean;
}

/**
 * Represents a planned workday with absolute start and end timestamps.
 */
export class Workday 
{
    /**
     * Creates a workday from persisted workday data.
     */
    constructor(private readonly data: WorkdayData) {
        this.assertValidData(data);
    }

    /**
     * Starts a new active workday from a start time and planned duration.
     */
    static start(startTime: Date, duration: Duration): Workday {
        const timer = new CountdownTimer(duration, startTime);

        return new Workday({
            start_time: startTime.toISOString(),
            duration: duration.asSeconds(),
            end_time: timer.getEndTime().toISOString(),
            active: true,
        });
    }

    /**
     * Returns the absolute start time.
     */
    get startTime(): Date {
        return new Date(this.data.start_time);
    }

    /**
     * Returns the planned workday duration.
     */
    get duration(): Duration {
        return Duration.seconds(this.data.duration);
    }

    /**
     * Returns the absolute end time.
     */
    get endTime(): Date {
        return new Date(this.data.end_time);
    }

    /**
     * Returns whether the workday is active.
     */
    get active(): boolean {
        return this.data.active;
    }

    /**
     * Returns a copy of this workday marked as finished.
     */
    finish(): Workday {
        return new Workday({
            ...this.data,
            active: false,
        });
    }

    /**
     * Returns serializable workday data.
     */
    toData(): WorkdayData {
        return { ...this.data };
    }

    private assertValidData(data: WorkdayData): void {
        const startTime = new Date(data.start_time);
        const endTime = new Date(data.end_time);

        if (!this.isValidDate(startTime)) {
            throw new Error("workday.start_time must be a valid date.");
        }

        if (!Number.isFinite(data.duration) || data.duration <= 0) {
            throw new Error("workday.duration must be greater than zero.");
        }

        if (!this.isValidDate(endTime)) {
            throw new Error("workday.end_time must be a valid date.");
        }

        if (endTime.getTime() <= startTime.getTime()) {
            throw new Error("workday.end_time must be after workday.start_time.");
        }
    }

    private isValidDate(value: Date): boolean {
        return !Number.isNaN(value.getTime());
    }
}
