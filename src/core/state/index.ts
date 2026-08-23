/**
 * Public surface of the generic state module.
 *
 * Consumers interact with {@link StateMachine} and implement {@link State}
 * (optionally via {@link BaseState}). The internal `StateTransitionTable` is a
 * routing detail owned by `StateMachine` and is not part of this surface.
 */
export { StateMachine } from "./StateMachine";
export { BaseState, type State } from "./State";
export type { StateTransition } from "./StateTransitionTable";
