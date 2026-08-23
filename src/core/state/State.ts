/**
 * A single state in a {@link StateMachine}, with a full lifecycle.
 *
 * - `start`  runs once when the state is entered.
 * - `update` runs on each tick.
 * - `finish` runs on each tick; returns the event to transition on, or `null`
 *   to stay in this state.
 * - `end`    runs once when the state is exited.
 * - `render` returns the state's view value.
 *
 * `R` is the render value type and `E` the machine's event type, both supplied
 * by the consumer so this stays free of any application concepts.
 */
export interface State<R, E extends string> {
    start(now: Date): void;
    update(now: Date): void;
    finish(now: Date): E | null;
    end(now: Date): void;
    render(now: Date): R;
}

/**
 * Convenience base with no-op lifecycle defaults. Subclasses override only what
 * they need and must implement {@link render}, whose default value cannot be
 * known generically.
 */
export abstract class BaseState<R, E extends string> implements State<R, E> {
    start(_now: Date): void {}
    update(_now: Date): void {}
    finish(_now: Date): E | null {
        return null;
    }
    end(_now: Date): void {}
    abstract render(now: Date): R;
}
