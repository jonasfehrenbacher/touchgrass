/**
 * Provides formatting for local clock times.
 */
export class LocalTimeFormatter {
    /**
     * Creates a local time formatter.
     */
    constructor(private readonly locale?: string | string[]) { }

    /**
     * Formats a date as a local hour and minute string.
     */
    format(date: Date): string {
        return new Intl.DateTimeFormat(this.locale, {
            hour: "2-digit",
            minute: "2-digit",
        }).format(date);
    }
}
