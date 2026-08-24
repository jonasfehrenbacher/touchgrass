/**
 * Converts workday domain objects to and from persisted JSON.
 */
import { Workday, type WorkdayData } from "../Workday";

/**
 * Serializes the active workday with a single source of truth for timing.
 */
export class WorkdayPersistenceSerializer
{
    /**
     * Converts a workday into a JSON string for persistence.
     */
    serialize(workday: Workday): string {
        return JSON.stringify(workday.toData());
    }

    /**
     * Restores a workday from persisted JSON.
     */
    deserialize(source: string): Workday | null {
        let data: unknown;

        try {
            data = JSON.parse(source) as WorkdayData;
        } catch {
            return null;
        }

        if (!this.isValidData(data)) {
            return null;
        }

        return new Workday(data);
    }

    private isValidData(data: unknown): data is WorkdayData {
        if (!data || typeof data !== "object") {
            return false;
        }

        const workdayData = data as WorkdayData;

        if (
            typeof workdayData.start_time !== "string" ||
            !Number.isFinite(workdayData.duration_seconds) ||
            workdayData.duration_seconds <= 0
        ) {
            return false;
        }

        const startTime = new Date(workdayData.start_time);

        return this.isValidDate(startTime);
    }

    private isValidDate(value: Date): boolean {
        return !Number.isNaN(value.getTime());
    }
}
