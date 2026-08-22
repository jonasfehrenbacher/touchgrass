/**
 * Converts workday domain objects to and from persisted JSON.
 */
import { Workday, type WorkdayData } from "../Workday";

/**
 * Serializes workday state using the persisted field names defined by the spec.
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
            workdayData.active !== true ||
            !Number.isFinite(workdayData.duration) ||
            workdayData.duration <= 0 ||
            typeof workdayData.start_time !== "string" ||
            typeof workdayData.end_time !== "string"
        ) {
            return false;
        }

        const startTime = new Date(workdayData.start_time);
        const endTime = new Date(workdayData.end_time);

        return (
            this.isValidDate(startTime) &&
            this.isValidDate(endTime) &&
            endTime.getTime() > startTime.getTime()
        );
    }

    private isValidDate(value: Date): boolean {
        return !Number.isNaN(value.getTime());
    }
}
