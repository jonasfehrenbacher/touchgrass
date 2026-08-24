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
    duration_seconds: number;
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
        return new Workday({
            start_time: startTime.toISOString(),
            duration_seconds: duration.asSeconds(),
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
        return Duration.seconds(this.data.duration_seconds);
    }

    /**
     * Returns the absolute end time calculated from the stored start and duration.
     */
    get endTime(): Date {
        return new CountdownTimer(this.duration, this.startTime).getEndTime();
    }

    /**
     * Returns serializable workday data.
     */
    toData(): WorkdayData {
        return { ...this.data };
    }

    private assertValidData(data: WorkdayData): void {
        const startTime = new Date(data.start_time);

        if (!this.isValidDate(startTime)) {
            throw new Error("workday.start_time must be a valid date.");
        }

        if (!Number.isFinite(data.duration_seconds) || data.duration_seconds <= 0) {
            throw new Error("workday.duration_seconds must be greater than zero.");
        }
    }

    private isValidDate(value: Date): boolean {
        return !Number.isNaN(value.getTime());
    }
}
