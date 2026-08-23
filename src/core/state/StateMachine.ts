/**
 * Defines a minimal application-independent finite state machine.
 */
export interface StateTransition<State extends string, Event extends string> {
    from: State;
    event: Event;
    to: State;
}

/**
 * Moves through explicit `from + event -> to` transitions.
 */
export class StateMachine<State extends string, Event extends string> {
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
     * Applies an event to the current state.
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
