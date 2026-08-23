/**
 * Defines a minimal application-independent state transition.
 */
export interface StateTransition<State extends string, Event extends string> {
    from: State;
    event: Event;
    to: State;
}

/**
 * Routes explicit `from + event -> to` transitions between state keys.
 *
 * This is pure routing: it holds the current key and validates or applies
 * events. Lifecycle and rendering live in {@link StateMachine}, which owns one
 * of these internally; consumers use `StateMachine`, not this table.
 */
export class StateTransitionTable<State extends string, Event extends string> {
    constructor(
        private state: State,
        private readonly transitions: readonly StateTransition<State, Event>[],
    ) { }

    /**
     * Returns the current state.
     */
    get current(): State {
        return this.state;
    }

    /**
     * Returns whether the current state accepts the given event.
     */
    can(event: Event): boolean {
        return this.transitions.some((transition) => this.matches(transition, event));
    }

    /**
     * Applies an event to the current state and returns the new state.
     */
    send(event: Event): State {
        const transition = this.transitions.find((candidate) => this.matches(candidate, event));

        if (!transition) {
            throw new Error(`Invalid state transition: ${this.state} -> ${event}.`);
        }

        this.state = transition.to;

        return this.state;
    }

    private matches(transition: StateTransition<State, Event>, event: Event): boolean {
        return transition.from === this.state && transition.event === event;
    }
}
