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
- The default views still need to consume this module in phase 4.

## 4. Default Views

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

## 5. Desktop Integration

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

## 6. Persistence and Recovery

- Save active workday state.
- Restore it when touchgrass restarts.
- Recalculate timer state from timestamps.
- Correctly enter overtime if the end time already passed.

**Done when:**
- Closing and reopening touchgrass restores an active workday.
- Restored time is recalculated from timestamps.
- Expired workdays restore directly into overtime.
- No decrementing counter is used as persisted timer state.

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
- [ ] Setup defaults to current time and 8 hours.
- [ ] Countdown overlay works.
- [ ] Timer states come from workday logic.
- [ ] Appearance comes from `touchgrass.toml`.
- [ ] Overtime works.
- [ ] End-of-day notification and popup work.
- [ ] Active workdays survive restart.

## Later

- Android support.
- More themes.
- Optional plugin/theme system.
- Additional end-of-day actions.
