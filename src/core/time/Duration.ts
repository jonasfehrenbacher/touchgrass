/**
 * Defines a small value object for durations.
 */
/**
 * Represents a duration that can be read in seconds or milliseconds.
 */
export class Duration {
    private constructor(private readonly milliseconds: number) {
        if (!Number.isFinite(milliseconds)) {
            throw new Error("Duration must be finite.");
        }
    }

    /**
     * Creates a duration from seconds.
     */
    static seconds(seconds: number): Duration {
        return new Duration(seconds * 1000);
    }

    /**
     * Creates a duration from milliseconds.
     */
    static milliseconds(milliseconds: number): Duration {
        return new Duration(milliseconds);
    }

    /**
     * Returns this duration in seconds.
     */
    asSeconds(): number {
        return this.milliseconds / 1000;
    }

    /**
     * Returns this duration in milliseconds.
     */
    asMilliseconds(): number {
        return this.milliseconds;
    }
}
