# touchgrass — Plan

## 1. Bootstrap

- Create a Tauri 2 project with Svelte and TypeScript.
- Set up the basic `src/core/` and `src/app/` structure.
- Add the initial `touchgrass.toml`.
- Verify development builds on Windows and Linux.

**Done when:**
- The app starts successfully in development.
- Windows and Linux builds can be produced.
- The basic source structure is in place.

## 2. Configuration

- Load `touchgrass.toml`.
- Add typed configuration.
- Validate required values.
- Support duration in seconds, for example:

```toml
[workday]
# Workday duration is in seconds.
default_duration_seconds = 28800
```

- Keep timer colors, thresholds, messages, and behavior configurable.

**Done when:**
- Valid configuration loads successfully.
- Invalid configuration produces a clear error.
- Optional values fall back to defaults.
- Application code consumes typed configuration values.

## 3. Workday Module — Done

Implement:

```text
app/modules/workday/
├── Workday.ts
├── WorkdayTimer.ts
└── persistence/
    ├── WorkdayPersistence.ts
    ├── WorkdayPersistenceSerializer.ts
    └── LocalStorageWorkdayPersistence.ts

core/time/
├── CountdownTimer.ts
├── Duration.ts
└── LocalTimeFormatter.ts
```

- Start and finish a workday.
- Calculate the absolute end time.
- Calculate remaining time and overtime from timestamps.
- Determine `working`, `ending`, and `overtime`.
- Persist and restore an active workday.

**Done when:**
- A workday can be started and finished.
- Remaining time is derived from absolute timestamps.
- Timer state changes correctly between `working`, `ending`, and `overtime`.
- An active workday can be restored after restart.

**Status:**
- Done in the workday module.
- Consumed by the default views in phase 4.

## 4. Default Views — Done

Implement:

```text
app/views/default/
├── SetupView.svelte
├── TimerView.svelte
└── EndOfDayView.svelte
```

- Setup view for start time and duration.
- Small desktop countdown overlay.
- End-of-day popup.
- Keep workday logic outside the views.

**Done when:**
- The setup view accepts start time and duration.
- Starting a workday shows the timer view.
- The timer view reflects workday state without owning timer logic.
- The end-of-day view appears when the workday ends.

**Status:**
- Done. All three default views are implemented and wired to `WorkdaySession`.
- Setup defaults to the current time (captured on submit) and offers an optional custom future start time, with strict `HH:MM(:SS)` duration validation and a live "session ends at" preview.
- The timer view ticks from session state and enters overtime; the end-of-day popup appears on the overtime transition.
- Native notifications and the optional end-of-day sound are deferred to phase 5.
- Dev support added: in-browser fallback config and a `touchgrass.reset()` console helper for clearing persistence.

## 5. Desktop Integration — Done

- Add autostart.
- Keep the timer always on top when configured.
- Position the timer from configuration.
- Add notifications.
- Add optional end-of-day sound.
- Verify behavior on Windows and Linux.

**Done when:**
- Autostart works on supported desktop platforms.
- The timer stays above normal windows when configured.
- Window position follows configuration.
- Notifications and optional sound work.
- Desktop behavior is verified on Windows and Linux.

**Status:**
- Done. Autostart is applied from `system.autostart.enabled` via `tauri-plugin-autostart` in the Rust layer.
- `presentWindow` sizes the frameless window to its content and applies per-state chrome: always-on-top and screen position from configuration, plus taskbar visibility (`panel` vs `overlay`).
- End-of-day effects (`triggerEndOfDayEffects`) send an OS notification and play an optional chime, both gated by `system.end_of_day.*` and degrading gracefully outside Tauri.
- Verified in the Linux dev build; Windows verification still relies on a native build on that platform.

## 6. Persistence and Recovery — Done

- Save active workday state.
- Restore it when touchgrass restarts.
- Recalculate timer state from timestamps.
- Correctly enter overtime if the end time already passed.

**Done when:**
- Closing and reopening touchgrass restores an active workday.
- Restored time is recalculated from timestamps.
- Expired workdays restore directly into overtime.
- No decrementing counter is used as persisted timer state.

**Status:**
- Done. `WorkdaySession.start` persists the active workday via `WorkdayPersistence` and `onMount` calls `WorkdaySession.restore`, which reloads it and resumes the timer.
- Persisted state is only `start_time`, `duration`, `end_time`, and `active`; timer state is always recomputed from those absolute timestamps against the current time, so no decrementing counter is stored.
- The serializer validates persisted data on load and rejects malformed or inactive entries, falling back to the setup screen.
- `restore` now marks the end-of-day popup as already shown when the restored workday's end has already passed, so expired workdays resume straight into overtime instead of re-opening the popup; `finish` clears persistence.

## 7. Themes / Alternative Views

- Keep views replaceable without changing workday logic.
- Add another theme only when useful.
- Do not build a plugin system for the MVP.

**Done when:**
- View code is clearly separated from workday logic.
- A future alternative view can consume the same state/configuration contract.
- No plugin infrastructure is required for the MVP.

## 8. MVP

The MVP is ready when:

- [ ] Windows works.
- [ ] Linux works.
- [ ] Autostart works.
- [x] Setup defaults to current time and 8 hours.
- [x] Countdown overlay works.
- [x] Timer states come from workday logic.
- [x] Appearance comes from `touchgrass.toml`.
- [x] Overtime works.
- [x] End-of-day notification and popup work.
- [x] Active workdays survive restart.

## Later

- Android support.
- More themes.
- Optional plugin/theme system.
- Additional end-of-day actions.
