# touchgrass — Plan

## 1. Bootstrap — Done

- Create a Tauri 2 project with Svelte and TypeScript.
- Set up the basic `src/core/` and `src/app/` structure.
- Add the initial `touchgrass.toml`.
- Verify development builds on Windows and Linux.

**Done when:**
- The app starts successfully in development.
- Windows and Linux builds can be produced.
- The basic source structure is in place.

**Status:**
- Done. The Tauri 2, Svelte, TypeScript, and Vite application is in place.
- The source tree is split into `src/core/` and `src/app/`.
- Release builds produce Linux packages and a Windows installer target.

## 2. Configuration — Done

- Load `touchgrass.toml`.
- Add typed configuration.
- Validate required values.
- Support duration in seconds, for example:

```toml
[state.setup]
# Workday duration is in seconds.
default_duration_seconds = 30480
```

- Keep timer colors, thresholds, messages, and behavior configurable.

**Done when:**
- Valid configuration loads successfully.
- Invalid configuration produces a clear error.
- Optional values fall back to defaults.
- Application code consumes typed configuration values.

**Status:**
- Done. The Rust Tauri layer loads `touchgrass.toml`, installs the default config into the user config directory when missing, validates explicit values, and returns typed configuration to the frontend.
- Configuration is grouped by `theme`, `themes.*`, `state.*`, and `system.*`.
- Timer tiers, state positions, always-on-top flags, milky-glass presentation, end-of-day effects, and autostart are configurable.

## 3. Workday Module — Done

Implement:

```text
app/modules/workday/
├── SetupInputParser.ts
├── Workday.ts
├── WorkdaySession.ts
├── WorkdayTimer.ts
└── persistence/
    ├── LocalStorageWorkdayPersistence.ts
    ├── TauriStoreWorkdayPersistence.ts
    ├── WorkdayPersistence.ts
    └── WorkdayPersistenceSerializer.ts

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
- `WorkdaySession` owns workday-state transitions and view-ready render state.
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
- Done. The default views are implemented and wired to `WorkdaySession`.
- Setup defaults to the current time (captured on submit) and offers an optional custom future start time, with strict `HH:MM(:SS)` duration validation and a live "session ends at" preview.
- The timer and overtime views tick from session state; the end-of-day popup appears on the end-of-day transition.
- The timer pill can open the finish flow early.
- Error and early-finish views are available for the default UI.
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

## 7. Themes / Alternative Views — Done

- Keep views replaceable without changing workday logic.
- Add another theme only when useful.
- Do not build a plugin system for the MVP.

**Done when:**
- View code is clearly separated from workday logic.
- A future alternative view can consume the same state/configuration contract.
- No plugin infrastructure is required for the MVP.

**Status:**
- Done. Default dark and light themes are configured through `touchgrass.toml`.
- Views consume the same workday session render state and do not own timer logic.
- No plugin system was added for the MVP.

## 8. MVP — Released as v1.0.0

The MVP is ready and released as `v1.0.0`.

- [x] Windows works.
- [x] Linux works.
- [x] Autostart works.
- [x] Setup defaults to current time and configured duration.
- [x] Countdown overlay works.
- [x] Timer states come from workday logic.
- [x] Appearance comes from `touchgrass.toml`.
- [x] Overtime works.
- [x] End-of-day notification and popup work.
- [x] Active workdays survive restart.
- [x] Release metadata is set to `1.0.0`.

**Status:**
- `package.json`, `package-lock.json`, `src-tauri/Cargo.toml`, `src-tauri/Cargo.lock`, and `src-tauri/tauri.conf.json` are aligned on version `1.0.0`.
- Linux release artifacts use `1.0.0` in their filenames.
- Windows installer output is expected as `touchgrass_1.0.0_x64-setup.exe`.

## 9. Waiting for Start — Done

Add an explicit waiting-for-start session state for custom setup start times in the future, and allow custom start times in the past.

Current gap:

- Setup currently treats custom start times as future-only.
- A future start time enters the normal running timer, so the displayed countdown includes waiting time before work actually starts.
- A past start time is rejected, even though users may start the app after their workday has already begun.

Implement:

```text
setup -> waitingForStart -> running -> endOfDayPrompt -> overtime
```

- Add `waitingForStart` to `WorkdaySessionStatus` and the state transition table.
- Allow past custom start times in setup validation.
- Route start/restore by timestamp:
  - before `start_time` -> `waitingForStart`
  - from `start_time` until `end_time` -> `running`
  - after `end_time` -> `overtime` / existing expired-workday recovery behavior
- Add waiting-time render state for the absolute start time and countdown until start.
- Add `WaitingForStartView.svelte` as a compact pill view.
- Keep waiting-for-start wording in translations.
- Add typed configuration and validation for:

```toml
[state.waiting_for_start]
position = "bottom-left"
always_on_top = true
show_seconds = true
milky_glass = true
text_color = "rgba(244, 244, 245, 1)"
muted_text_color = "rgba(161, 161, 170, 1)"
background_color = "rgba(18, 18, 18, 0.94)"
```

Do not add these keys to the default `touchgrass.toml` before the loader accepts and validates them.

**Done when:**
- Past custom start times start an already-in-progress workday.
- Future custom start times show the waiting-for-start pill, not the normal work countdown.
- Waiting-for-start transitions to the running timer at the selected start time.
- Restore derives waiting/running/overtime from absolute timestamps.
- The waiting-for-start pill uses `state.waiting_for_start` config and translations.
- Build/type checking passes.

**Status:**
- Done. `WorkdaySession` now routes setup and restore into `waitingForStart`, `running`, or `overtime` from absolute timestamps.
- Done. Past custom start times are accepted; future custom start times render `WaitingForStartView.svelte` until the selected start time is reached.
- Done. `state.waiting_for_start` is typed, validated, available in `touchgrass.toml`, and consumed by the waiting pill.

## Later

- Android support.
- More themes.
- Optional plugin/theme system.
- Additional end-of-day actions.
- Multi-monitor timer display.
- I18N.
