import type { State } from "./State";
import { StateTransitionTable, type StateTransition } from "./StateTransitionTable";

/**
 * A finite state machine that also drives each state's lifecycle.
 *
 * Routing is delegated to an internal {@link StateTransitionTable}; on top of
 * that this owns the state objects and calls their lifecycle hooks — `end`/
 * `start` around a transition, and `update`/`finish`/`render` on each tick.
 *
 * This is intentionally more than a textbook FSM: it is the single class a
 * consumer interacts with, so it carries the lifecycle and rendering the
 * transition table deliberately does not.
 *
 * `S` are state keys, `E` events, and `R` the render value produced by states.
 */
export class StateMachine<S extends string, E extends string, R> {
    private readonly table: StateTransitionTable<S, E>;

    constructor(
        initial: S,
        transitions: readonly StateTransition<S, E>[],
        private readonly states: Record<S, State<R, E>>,
    ) {
        this.table = new StateTransitionTable(initial, transitions);
    }

    /**
     * Returns the current state key.
     */
    get current(): S {
        return this.table.current;
    }

    /**
     * Applies an event: fires the exited state's `end`, switches, then the
     * entered state's `start`. Returns `false` (and does nothing) when the
     * current state does not accept the event.
     */
    send(event: E, now: Date): boolean {
        if (!this.table.can(event)) {
            return false;
        }

        this.states[this.table.current].end(now);
        const to = this.table.send(event);
        this.states[to].start(now);

        return true;
    }

    /**
     * Advances the current state: runs `update`, applies any event `finish`
     * returns, and returns the resulting state's render value.
     */
    tick(now: Date): R {
        const state = this.states[this.table.current];
        state.update(now);

        const event = state.finish(now);
        if (event) {
            this.send(event, now);
        }

        return this.render(now);
    }

    /**
     * Returns the current state's render value without advancing anything.
     */
    render(now: Date): R {
        return this.states[this.table.current].render(now);
    }
}
