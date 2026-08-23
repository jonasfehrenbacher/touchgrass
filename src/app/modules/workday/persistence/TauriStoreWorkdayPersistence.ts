/**
 * Provides a Tauri Store-backed workday persistence implementation.
 */
import { load, type Store } from "@tauri-apps/plugin-store";
import { Workday } from "../Workday";
import type { WorkdayPersistence } from "./WorkdayPersistence";
import { WorkdayPersistenceSerializer } from "./WorkdayPersistenceSerializer";

/**
 * Store file kept in the OS app-data directory. Unlike webview localStorage this
 * survives restarts and origin changes, since it is managed by the backend.
 */
const STORE_FILE = "workday.json";
const ACTIVE_WORKDAY_KEY = "activeWorkday";

/**
 * Persists the active workday in a Tauri Store file.
 *
 * The serialized workday string is the stored value, so validation and the
 * persisted field names stay shared with {@link WorkdayPersistenceSerializer};
 * this adapter only swaps the storage backend. Requires the Tauri backend, so
 * the app falls back to localStorage in plain-browser dev.
 */
export class TauriStoreWorkdayPersistence implements WorkdayPersistence
{
    private storePromise: Promise<Store> | null = null;

    /**
     * Creates a Tauri Store persistence adapter.
     */
    constructor(
        private readonly serializer = new WorkdayPersistenceSerializer(),
    ) { }

    /**
     * Saves the active workday to the store file.
     */
    async save(workday: Workday): Promise<void> {
        const store = await this.getStore();
        await store.set(ACTIVE_WORKDAY_KEY, this.serializer.serialize(workday));
        await store.save();
    }

    /**
     * Loads the active workday from the store file.
     */
    async load(): Promise<Workday | null> {
        const store = await this.getStore();
        const storedWorkday = await store.get<string>(ACTIVE_WORKDAY_KEY);

        if (typeof storedWorkday !== "string") {
            return null;
        }

        return this.serializer.deserialize(storedWorkday);
    }

    /**
     * Clears the active workday from the store file.
     */
    async clear(): Promise<void> {
        const store = await this.getStore();
        await store.delete(ACTIVE_WORKDAY_KEY);
        await store.save();
    }

    /**
     * Loads the store file once and reuses it. Writes are flushed explicitly by
     * each operation, so auto-save is disabled.
     */
    private getStore(): Promise<Store> {
        if (!this.storePromise) {
            this.storePromise = load(STORE_FILE, { autoSave: false });
        }

        return this.storePromise;
    }
}
