# AGENTS.md

## Purpose

This file defines how coding agents should work on **touchgrass**.

- `SPEC.md` defines what correct behavior and architecture mean.
- `PLAN.md` defines what should be implemented next.
- `AGENTS.md` defines how changes should be made.

Do not modify these control files unless explicitly requested.

If they conflict, surface the conflict instead of silently choosing an interpretation.

## Behavior

### Think Before Coding

- Read the relevant parts of `SPEC.md` and `PLAN.md`.
- State assumptions that materially affect the implementation.
- Surface multiple reasonable interpretations instead of choosing silently.
- Prefer the simpler valid approach.
- Push back on unnecessary complexity.
- If something material is unclear, name the ambiguity before coding.

For trivial tasks, keep this lightweight.

### Simplicity First

- Write the minimum code needed for the current requirement.
- Do not add unrequested features.
- Do not add speculative abstractions or configurability.
- Do not build infrastructure for hypothetical future needs.
- Prefer straightforward code over clever code.
- Simplify implementations that are much larger than necessary.

### Surgical Changes

- Touch only what the task requires.
- Do not refactor, rename, or reformat unrelated code.
- Match the existing project style.
- Do not remove unrelated dead code.
- Mention unrelated issues instead of fixing them without being asked.
- Remove only artifacts made obsolete by your own changes.

Every changed line should trace back to the requested change.

## Architecture

Follow `SPEC.md`.

- `core/` stays application-independent.
- `app/` contains touchgrass-specific behavior.
- Workday logic belongs in `app/modules/workday/`.
- Views consume state; they do not own workday-state logic.
- Platform-specific presentation stays outside workday logic.
- Runtime behavior comes from `touchgrass.toml` where specified.
- Platform-specific code must not leak into shared workday logic.
- Do not introduce architectural layers without a concrete need.
- Do not move code into `core/` merely because it could be reusable.
- Do not create files or directories until they contain required code.

## Coding Rules

### English

Use English for comments, documentation, logs, error messages, user-facing strings, identifiers where practical, and configuration descriptions.

### Comments

Comment files, classes, and functions when the comment adds useful context.

Useful comments explain purpose, non-obvious behavior, constraints, architectural intent, or surprising decisions.

Do not add comments that only restate obvious code.

Do not delete existing comments without a good reason, such as:

- the comment became incorrect,
- the documented code was removed,
- the comment is misleading,
- clearer documentation replaces it.

Update comments when behavior changes.

### No Backward Compatibility

Do not preserve backward compatibility unless explicitly required.

Avoid compatibility shims, deprecated aliases, migration branches, fallback behavior for old APIs, and duplicate old/new configuration formats.

### CSS

Use **BEM** naming.

```css
.timer {}
.timer__value {}
.timer__status {}
.timer--overtime {}
```

Avoid deeply nested selectors and DOM-structure-dependent styling when a BEM class is appropriate.

### Dependencies and Tooling

- Do not add dependencies unless necessary.
- Prefer existing dependencies and platform APIs.
- Use the existing package manager and tooling.
- Do not switch package managers, formatters, linters, build tools, or frameworks unless explicitly requested.
- Do not add unrelated generated scaffolding.

### Secrets

- Never commit secrets, tokens, credentials, or private keys.
- Do not commit machine-specific paths or local-only configuration.

### Tests

Do **not** create automated tests unless explicitly requested.

Do not add unit, integration, end-to-end, test scaffolding, or test-only dependencies.

If relevant tests already exist, do not delete or disable them.

## Verification

Do not mark work complete without checking the result.

Use the most appropriate available verification:

- compilation,
- type checking,
- linting,
- formatting checks,
- existing tests,
- running the application,
- manual behavior verification.

For non-trivial tasks, use a short plan:

```text
1. Change X → verify: expected result
2. Change Y → verify: expected result
3. Integrate → verify: build/manual check
```

Before finishing:

- Confirm the implementation matches `SPEC.md`.
- Confirm the work aligns with `PLAN.md`.
- Check that no unrelated files changed.
- Remove artifacts made unnecessary by your changes.
- Update affected comments.
- Verify the build or relevant behavior.
- Report remaining limitations clearly.

## Priority

When the project does not specify a choice, prefer:

1. Correctness
2. Simplicity
3. Consistency
4. Small diffs
5. Maintainability
6. Extensibility

Do not sacrifice simplicity for hypothetical extensibility.
