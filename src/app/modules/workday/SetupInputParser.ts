/**
 * Interprets and formats the setup form values.
 *
 * Both WorkdaySession (authoritative parsing on submit) and SetupView (live
 * end-time preview) rely on these, so they live outside either one to avoid
 * duplicating the format rules.
 */
export class SetupInputParser {
    /**
     * Parses an "HH:MM" clock time into an absolute Date on the same day as `now`.
     * Returns null when the value is not a valid 24-hour local time.
     */
    static parseStartTime(value: string, now: Date): Date | null {
        const match = /^(\d{2}):(\d{2})$/.exec(value.trim());

        if (!match) {
            return null;
        }

        const hours = Number(match[1]);
        const minutes = Number(match[2]);

        if (hours > 23 || minutes > 59) {
            return null;
        }

        const startTime = new Date(now);
        startTime.setHours(hours, minutes, 0, 0);

        return startTime;
    }

    /**
     * Parses an "HH:MM" or "HH:MM:SS" duration into seconds.
     * Returns null when malformed or not greater than zero.
     */
    static parseDurationSeconds(value: string): number | null {
        const match = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(value.trim());

        if (!match) {
            return null;
        }

        const hours = Number(match[1]);
        const minutes = Number(match[2]);
        const seconds = match[3] ? Number(match[3]) : 0;

        if (minutes > 59 || seconds > 59) {
            return null;
        }

        const totalSeconds = hours * 3600 + minutes * 60 + seconds;

        return totalSeconds > 0 ? totalSeconds : null;
    }

    /**
     * Returns whether a start time falls before the current minute, i.e. in the past.
     */
    static isPastStartTime(startTime: Date, now: Date): boolean {
        const currentMinute = new Date(now);
        currentMinute.setSeconds(0, 0);

        return startTime.getTime() < currentMinute.getTime();
    }

    /**
     * Formats a Date as an "HH:MM" clock time.
     */
    static formatClockTime(date: Date): string {
        return `${this.pad(date.getHours())}:${this.pad(date.getMinutes())}`;
    }

    /**
     * Formats a duration in seconds as "HH:MM", or "HH:MM:SS" when seconds are present.
     */
    static formatDuration(totalSeconds: number): string {
        const hours = Math.floor(totalSeconds / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        const seconds = totalSeconds % 60;
        const value = `${this.pad(hours)}:${this.pad(minutes)}`;

        return seconds === 0 ? value : `${value}:${this.pad(seconds)}`;
    }

    private static pad(value: number): string {
        return value.toString().padStart(2, "0");
    }
}
