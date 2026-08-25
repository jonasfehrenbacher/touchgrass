import { invoke } from "@tauri-apps/api/core";

export type LogLevel = "debug" | "info" | "warn" | "error";

/**
 * Frontend logger backed by the Rust file logger when Tauri is available.
 */
export class Logger {
    static debug(category: string, message: string, details?: unknown): Promise<void> {
        return this.write("debug", category, message, details);
    }

    static info(category: string, message: string, details?: unknown): Promise<void> {
        return this.write("info", category, message, details);
    }

    static warn(category: string, message: string, details?: unknown): Promise<void> {
        return this.write("warn", category, message, details);
    }

    static error(category: string, message: string, details?: unknown): Promise<void> {
        return this.write("error", category, message, details);
    }

    static openLogFile(): Promise<void> {
        if (!this.isTauriAvailable()) {
            return Promise.reject(new Error("Tauri backend is unavailable."));
        }

        return invoke<void>("open_log_file");
    }

    static details(details: unknown): string {
        if (details instanceof Error) {
            return details.stack ?? details.message;
        }

        if (typeof details === "string") {
            return details;
        }

        try {
            return JSON.stringify(details);
        } catch {
            return String(details);
        }
    }

    private static async write(
        level: LogLevel,
        category: string,
        message: string,
        details?: unknown,
    ): Promise<void> {
        const normalizedDetails = details === undefined ? null : this.details(details);

        if (!this.isTauriAvailable()) {
            this.writeConsole(level, category, message, normalizedDetails);
            return;
        }

        try {
            await invoke("log_message", {
                level,
                category,
                message,
                details: normalizedDetails,
            });
        } catch (error) {
            this.writeConsole("warn", "logger", "Failed to write persistent log entry.", error);
            this.writeConsole(level, category, message, normalizedDetails);
        }
    }

    private static writeConsole(
        level: LogLevel,
        category: string,
        message: string,
        details?: unknown,
    ): void {
        const line = `[${new Date().toISOString()}] ${level.toUpperCase()} ${category}: ${message}`;
        const detailText = details === undefined || details === null ? "" : ` ${this.details(details)}`;

        if (level === "error") {
            console.error(`${line}${detailText}`);
        } else if (level === "warn") {
            console.warn(`${line}${detailText}`);
        } else {
            console.info(`${line}${detailText}`);
        }
    }

    private static isTauriAvailable(): boolean {
        return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
    }
}
