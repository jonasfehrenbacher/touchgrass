/**
 * Defines the persistence contract for active workdays.
 */
import { Workday } from "../Workday";

/**
 * Stores, restores, and clears the active workday for the application.
 */
export interface WorkdayPersistence {
    /**
     * Saves the currently active workday.
     */
    save(workday: Workday): void | Promise<void>;

    /**
     * Loads the active workday, or returns null when none can be restored.
     */
    load(): Workday | null | Promise<Workday | null>;

    /**
     * Clears the active workday from persistence.
     */
    clear(): void | Promise<void>;
}
