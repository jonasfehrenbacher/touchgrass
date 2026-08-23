# State Lifecycle & Config Redesign

::: info Status
Implemented. Captures the decisions from the config-naming and state-modelling
discussion; the sections below describe the shipped design. Type-checked
(`svelte-check`) and compiled (`cargo build`); runtime verification still
recommended.
:::

This note bundles three connected changes:

1. Rename the `touchgrass.toml` sections so they describe **states** and
   **system** concerns.
2. Remove "overtime" from the timer and model it as a **separate state**.
3. Give every state a uniform **lifecycle** (`start` / `update` / `finish` /
   `end`, plus `render`).

They are connected: once overtime is its own state and every state owns its
lifecycle, the config sections fall out naturally as one section per state.

## Motivation

Today "overtime" is modelled twice — as a `TimerState`
(`working | ending | overtime`) **and** as a session status — and the timer
path fuses counting down with counting up (count-up value, the `+` prefix, and
floor-vs-ceil rounding all branch on `state === "overtime"`). State logic is
spread across `WorkdaySession` conditionals rather than owned by each phase.

The goal is a model where each phase is a self-describing unit: it knows what it
does, when it is finished, and what it renders.

## 1. Config taxonomy: `state.*` + `system.*`

Group config by **app phase** (what the user experiences) and by **system**
integration. `state.*` mirrors the real state machine in
`WorkdaySession`; `system.*` mirrors native integration (autostart,
notifications).

**Before**

```toml
[timer]
position = "bottom-left"
# ...
[timer.states.working]
[timer.states.ending]
[timer.states.overtime]   # removed — see §2

[startup]
launch_on_boot = true

[overtime]
count_up = true

[end_of_day]
notification = true
sound = true
show_popup = true
message = "Touch grass."
```

**After**

```toml
[state.setup]
default_duration_seconds = 28800   # the default the setup screen presents

[state.timer]
position = "bottom-left"
always_on_top = true
show_seconds = true
background_color = "#000000"
[state.timer.tiers.working]        # renamed states -> tiers (colour thresholds)
min_remaining_ratio = 0.5
text_color = "#00c853"
[state.timer.tiers.ending]
min_remaining_ratio = 0.0
text_color = "#ff9800"

[state.overtime]
count_up = true
text_color = "#f44336"             # overtime owns its own colour now

[state.end_of_day]
show_popup = true
message = "Touch grass."

[system.autostart]
enabled = true                     # was [startup].launch_on_boot

[system.end_of_day]
notification = true                # native end-of-day effects
sound = true
```

Key moves:

- `startup.launch_on_boot` is **not** a view or a state — it is native
  autostart → `system.autostart`.
- `end_of_day.notification` / `sound` are native → `system.end_of_day`; only
  the popup content (`show_popup`, `message`) stays with the state.
- `workday.default_duration_seconds` has no phase of its own; it is the default
  the setup screen presents → `state.setup`. Promote a dedicated section later
  only if more pure workday rules accumulate.

::: warning Naming
Rename the timer colour tiers from `states` to `tiers` (`working`, `ending`).
"States" collided with the real states; the timer only has **colour
thresholds** while counting down. This removes the last `overtime` name clash.
:::

## 2. Overtime is a separate state, not a timer tier

The state flow is a chain, not a timer with a trailing mode:

```text
setup --> timer --> end of day --> overtime --> (closed)
```

The **timer** counts **down** only. Reaching zero is its *terminal condition*
("finished"), not a state it keeps living in. It knows nothing about counting
up, the `+` prefix, rounding, or the overtime colour.

The **overtime** state counts **up** from the end time and owns all of that
count-up presentation plus its own `text_color`.

Consequences:

- `TimerState = "working" | "ending"` — the `overtime` member is deleted.
- The count-up value, `+` prefix, and floor rounding move **out** of the shared
  timer formatter and become the overtime state's own formatting. No `state`
  flag threads both paths.
- The `running -> end of day` transition fires on the timer's *finished* check
  (`remaining <= 0`), not on a `TimerState === "overtime"` value.
- The dead `min_remaining_ratio` on the old overtime tier disappears with it.

::: info Future
Today the **end of day** state runs with neither timer nor overtime active.
Whether overtime should tick *behind* the popup (so the count-up is already
advanced on dismiss) is a separate future decision. This decomposition does not
block it — overtime is self-contained.
:::

## 3. State lifecycle interface

Every state implements a uniform lifecycle. States provide no-op defaults and
implement only what they need.

```text
start()   // on enter  — one-time setup
update()  // per tick  — advance state-specific logic
finish()  // per tick  — return the event to transition on, or null to stay
end()     // on exit   — one-time teardown
render()  // per tick  — return the immutable view shape for Svelte
```

Lifecycle: `start()` → (`update()` / `finish()` / `render()` looped) → `end()`.

`finish()` returns the **event** to fire (or `null`), not a bool. Only the state
knows both "am I done" and "where next" (e.g. running's
`showPopup ? "showEndOfDay" : "enterOvertime"`), so the machine can apply the
returned event generically without holding app policy.

**Driver loop** (owned by the machine)

```text
send(event):
    current.end()
    switch(event)          # via the transition table
    current.start()

tick():
    current.update()
    event = current.finish()
    if event: send(event)
    return current.render()
```

Responsibilities per state:

| State       | `start()`                      | `update()`               | `finish()`          | `end()`             |
| ----------- | ------------------------------ | ------------------------ | ------------------- | ------------------- |
| setup       | seed default start/duration    | —                        | valid Start pressed | —                   |
| timer       | build timer, persist workday   | count down, pick tier    | `remaining <= 0`    | —                   |
| end of day  | show popup + notify/sound      | —                        | user dismisses      | —                   |
| overtime    | mark overtime baseline         | count up, `+`, colour    | user finishes       | clear persistence   |
| closed      | close window / terminate app   | —                        | —                   | —                   |

Cleanups this enables:

- **`endOfDayShown` guard disappears.** Showing the popup once becomes
  `endOfDay.start()`, called exactly once on entry by construction.
- **Persistence clearing** moves into the owning state's `end()`.
- **The "Close terminates the app" task** becomes `closed.start()` — the
  terminate action lives with the state, not a view handler.

### Generic `core/state` module

The driver is application-independent, so it lives in `core/state/` and is
parametrised by the app's render shape `R` and event set `E`:

- **`State<R, E>`** — the lifecycle interface (`start`/`update`/`finish`/`end`/
  `render`), plus `BaseState<R, E>` with no-op defaults.
- **`StateMachine<S, E, R>`** — the single class a consumer uses. It owns the
  state objects and drives their lifecycle: `send(event, now)` fires
  `end`→switch→`start`; `tick(now)` runs `update`, applies `finish`'s event, and
  returns `render`.
- **`StateTransitionTable<S, E>`** — the routing detail (`from + event → to`),
  owned privately by `StateMachine`. Not part of the module's public surface
  (`index.ts` exports `StateMachine`, `State`, `BaseState`, `StateTransition`).

`WorkdayState` is just `State<WorkdaySessionRenderState, WorkdaySessionEvent>`;
`WorkdaySession` shrinks to persistence I/O plus wiring the states and
transitions into a `StateMachine`. Naming: the lifecycle-driving class keeps the
familiar name `StateMachine`; the pure table is the less-common
`StateTransitionTable`, since consumers rarely touch it directly.

### Division of responsibility

The transition table stays the **router** — it validates events and switches
keys. The state's `finish()` owns the completion branch
(`showPopup ? end of day : overtime`); the machine just applies whatever event
it returns. Clear split: the table validates *whether* an event is legal, the
state decides *which* event, and the machine performs the switch and hooks.

## Resolved decisions

1. **Exactly-once enforcement.** `start()`/`end()` fire only inside the driver's
   private `transition()`, never per tick. The initial `setup` state is entered
   *without* a transition, so its `start()` (which resets the workday) does not
   run on construction — important so `restore()` can load persistence first.
2. **Same-tick entry.** After a transition, the driver renders the *new* state
   on the same tick, so a restore already in overtime shows a filled frame
   immediately.
3. **`finish()` stays a bool.** It reports doneness only; the transition table
   routes. Only `running` finishes on time, so the driver holds the single
   `showPopup ? end-of-day : overtime` branch alongside the table.
4. **All states share the interface** (per decision). `setup`/`closed` are
   event-driven, so their `finish()` uses the no-op default (`false`) and they
   transition via explicit event methods; tick-driven states override `finish()`.

## Implementation notes

- **Persistence stays at the async session boundary.** `start`/`restore`/
  `finish` `await` `save`/`load`/`clear`; the state lifecycle callbacks are
  synchronous. This keeps `tick()` sync (called every second) and avoids async
  lifecycle plumbing while localStorage persistence is effectively synchronous.
- **`closed` is platform-agnostic.** The state carries no native behavior; the
  app layer (`App.svelte`) closes the window when the session reaches `closed`.
- **`endOfDayShown`** is now set in `EndOfDayState.start()` (shown once on
  entry) rather than by a manual guard in `tick()`.

## Impact map

Files this refactor touches (no back-compat for old TOML keys today — decide
whether to warn on unknown sections):

- `touchgrass.toml` — new `state.*` / `system.*` layout.
- `src-tauri/src/config.rs` — restructure structs (`ViewConfig`-style per-state),
  delete `OvertimeTimerStateConfig`, add `text_color` to overtime and
  `default_duration_seconds` to setup, move autostart/notification under
  `system`, update `validate_*`.
- `src/app/config.ts` — mirror the types and defaults.
- `src/app/modules/workday/WorkdayTimer.ts` — `TimerState` loses `overtime`;
  expose a finished check; drop overtime formatting.
- `src/core/state/` — new generic module: `State.ts` (`State`/`BaseState`),
  `StateTransitionTable.ts` (the routing table, renamed from the old
  `StateMachine`), `StateMachine.ts` (the lifecycle-driving machine), `index.ts`
  (public surface).
- `src/app/modules/workday/WorkdaySession.ts` — states become `State<…>`
  subclasses; the session wires them into a `StateMachine` and keeps only
  persistence I/O. `endOfDayShown`, popup trigger, and colour selection now live
  in the owning states.
- `src/app/App.svelte` — `closeApp` drives the `closed` transition; the app
  layer performs the actual window teardown.
- `docs/vitepress/architecture.md` — update the config and state sections.

