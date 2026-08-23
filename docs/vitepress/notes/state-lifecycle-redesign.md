# State Lifecycle & Config Redesign

::: info Status
Design proposal — not yet implemented. Captures the decisions from the
config-naming and state-modelling discussion so the refactor can be planned as
one coherent change.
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
launch_on_boot = true              # was [startup]

[system.notification]
notification = true                # end-of-day notify + sound live here
sound = true
```

Key moves:

- `startup.launch_on_boot` is **not** a view or a state — it is native
  autostart → `system.autostart`.
- `end_of_day.notification` / `sound` are native → `system.notification`; only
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
finish()  // per tick  — returns true when the state is done
end()     // on exit   — one-time teardown
render()  // per tick  — return the immutable view shape for Svelte
```

Lifecycle: `start()` → (`update()` / `finish()` / `render()` looped) → `end()`.

**Driver loop**

```text
transition(from, to):
    from.end()
    to.start()

tick():
    current.update()
    if current.finish():
        transition(current, route(current))   # route via the transition table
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

### Division of responsibility

The declarative transition table stays the **router** — it owns the branch
(`showPopup ? end of day : overtime`) and the user-event transitions. The
lifecycle callbacks are purely **behaviour**. Two mechanisms, clear split: the
table says *where next*, the callbacks say *what happens*.

## Open decisions

1. **Exactly-once enforcement.** `start()`/`end()` must fire only inside
   `transition()`, never per tick. Centralise there so no state re-runs entry
   logic on every `update()`.
2. **Same-tick entry.** On entering a state, run its `update()`/`finish()` on
   the *same* tick or the *next* one? It matters for restore: a workday restored
   *already* in overtime should `start()` and immediately render a non-blank
   frame. Pick one rule and apply it everywhere.
3. **`finish()` stays a bool.** It reports doneness only; the transition table
   decides the destination. Keeps "am I done" separate from "what's next".
4. **Event-driven vs tick-driven states.** `timer`/`overtime` finish on time —
   `finish()` polling fits. `setup`/`closed` finish on a user action; their
   `finish()` returns a flag flipped by an event handler. Decide whether all
   states share the interface or only the tick-driven ones.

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
- `src/app/modules/workday/WorkdaySession.ts` — introduce the state lifecycle
  (`start`/`update`/`finish`/`end`/`render`); move `endOfDayShown`, persistence
  clearing, popup trigger, and colour selection into the owning states.
- `src/app/App.svelte` — drive `tick()`/`render()`; `closeApp` becomes the
  `closed` state's entry.
- `docs/vitepress/architecture.md` — update the config and state sections.
</content>
</invoke>
