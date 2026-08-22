/**
 * Provides a localStorage-backed workday persistence implementation.
 */
import { Workday } from "../Workday";
import type { WorkdayPersistence } from "./WorkdayPersistence";
import { WorkdayPersistenceSerializer } from "./WorkdayPersistenceSerializer";

const ACTIVE_WORKDAY_STORAGE_KEY = "touchgrass.activeWorkday";

/**
 * Persists the active workday in browser localStorage.
 */
export class LocalStorageWorkdayPersistence implements WorkdayPersistence
{
    /**
     * Creates a localStorage persistence adapter.
     */
    constructor(
        private readonly storage?: Storage,
        private readonly serializer = new WorkdayPersistenceSerializer(),
    ) { }

    /**
     * Saves the active workday in localStorage.
     */
    save(workday: Workday): void {
        this.getStorage().setItem(ACTIVE_WORKDAY_STORAGE_KEY, this.serializer.serialize(workday));
    }

    /**
     * Loads the active workday from localStorage.
     */
    load(): Workday | null {
        const storedWorkday = this.getStorage().getItem(ACTIVE_WORKDAY_STORAGE_KEY);

        if (!storedWorkday) {
            return null;
        }

        return this.serializer.deserialize(storedWorkday);
    }

    /**
     * Clears the active workday from localStorage.
     */
    clear(): void {
        this.getStorage().removeItem(ACTIVE_WORKDAY_STORAGE_KEY);
    }

    private getStorage(): Storage {
        if (this.storage) {
            return this.storage;
        }

        if (typeof localStorage === "undefined") {
            throw new Error("Workday persistence requires localStorage.");
        }

        return localStorage;
    }
}
