# touchgrass — Software Specification
## 1. Overview
**touchgrass** is a lightweight desktop application that helps users stop working when their planned workday ends.

It starts with the operating system, asks the user to confirm the current start time and work duration, then shows a small always-visible countdown. After zero, the timer enters overtime and counts upward.

> Your workday has an end. touchgrass makes sure you notice it.
## 2. Goals
- Start automatically with the operating system.
- Default start time to the current local time.
- Default duration to `28800` seconds.
- Show a small countdown during the workday.
- Keep the timer visible above normal desktop windows where supported.
- Distinguish `working`, `ending`, and `overtime`.
- Signal clearly when the workday ends.
- Keep runtime configuration in one file.
- Support Windows and Linux first.
- Keep the architecture compatible with future Android support.

Non-goals for the MVP: usage tracking, app blocking, cloud sync, accounts, telemetry, payroll, or employer monitoring.
## 3. Technology
- Tauri 2
- Svelte
- TypeScript
- CSS
- Vite
- Rust only for Tauri/native integration

Target platforms:

1. Windows
2. Linux
3. Android later

Workday logic must remain independent of platform-specific presentation.
## 4. Architecture
```text
src/
├── core/
└── app/
```
### `core/`
Contains reusable, application-independent code.

It must not know about touchgrass-specific concepts such as workdays, timer states, touchgrass configuration, or touchgrass views.

Generic platform helpers may eventually live in `core/platform/`, but only when genuinely needed.
### `app/`
Contains all touchgrass-specific code:

- configuration,
- modules,
- views/themes,
- touchgrass-specific platform behavior.

Dependency direction:
```text
app/ → core/
```
`core/` must never depend on `app/`.

Do not create abstractions merely because they might be useful later.
## 5. Configuration
All user-facing runtime configuration lives in:
```text
touchgrass.toml
```
Toolchain files such as `package.json`, `Cargo.toml`, and `tauri.conf.json` remain separate because their tools require them.

Example:
```toml
[workday]
# Workday duration is in seconds.
default_duration_seconds = 28800

[timer]
position = "bottom-left"
always_on_top = true
show_seconds = true
background_color = "#000000"

[timer.states.working]
min_remaining_ratio = 0.5
text_color = "#00c853"

[timer.states.ending]
min_remaining_ratio = 0.0
text_color = "#ff9800"

[timer.states.overtime]
text_color = "#f44336"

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
Duration uses seconds:
```toml
# Workday duration is in seconds.
default_duration_seconds = 28800
```

Rules:

- Missing optional values use defaults.
- Invalid explicit values produce a clear error.
- Duration must be greater than zero.
- State ratios must be between `0.0` and `1.0`.
- Colors, thresholds, durations, messages, and behavior toggles must not be duplicated as hard-coded application constants.
## 6. Startup Flow
On launch, touchgrass shows:
```text
┌───────────────────────────────────┐
│            touchgrass             │
│  Start time       08:42           │
│  Work duration    08:00           │
│       [ Close ]   [ Start ]       │
└───────────────────────────────────┘
```
Start time defaults to current local time and is editable.

Duration defaults to configured duration and is editable.

Pressing **Start**:

1. Validate input.
2. Calculate absolute end time.
3. Persist the active workday.
4. Hide/close setup.
5. Show the timer.

Pressing **Close** exits without starting a workday.
## 7. Workday Module
The primary application module is:
```text
app/modules/workday/
├── Workday.ts
├── WorkdayTimer.ts
└── persistence/
    ├── WorkdayPersistence.ts
    ├── WorkdayPersistenceSerializer.ts
    └── LocalStorageWorkdayPersistence.ts
```
`Workday.ts` owns the workday data shape, start, end-time calculation, active state, and finish behavior.

`WorkdayTimer.ts` owns remaining time, overtime, and semantic timer state. It must contain no UI code, hard-coded colors, or platform-specific presentation.

`persistence/` stores enough state to restore a workday after restart:
```text
start_time
duration
end_time
active
```
Reusable countdown and duration code lives in:
```text
core/time/
├── CountdownTimer.ts
├── Duration.ts
└── LocalTimeFormatter.ts
```
`core/time/` must remain independent of touchgrass-specific workday state, configuration, views, or platform presentation.

Session, timer, and end-of-day all belong to this one domain module.
## 8. Timer Model
The timer uses absolute timestamps:
```text
end_time = start_time + duration
remaining = end_time - current_time
```
A decrementing second counter must not be the source of truth.

This keeps the timer correct after sleep, stalls, suspension, or restart.
## 9. Timer States
Semantic states:
```text
working
ending
overtime
```
With the default 50% threshold:
```text
08:00 → 04:00   working
04:00 → 00:00   ending
< 00:00         overtime
```
Overtime may count upward:
```text
+00:17:43
```
Timer logic must not assume any particular colors. Green, orange, and red are only default configured values.
## 10. Presentation
### Desktop
Windows and Linux show a small overlay:
```text
┌──────────────┐
│   07:58:32   │
└──────────────┘
```
It should be:

- borderless,
- non-resizable,
- always on top when configured,
- hidden from taskbar/dock where supported,
- positioned from configuration,
- small and unobtrusive.

Default position: `bottom-left`.
### Android later
Android must not be forced to imitate desktop window behavior.

A future mobile implementation may use notifications, widgets, a dedicated screen, or other platform-appropriate mechanisms while reusing the same workday/timer logic.
## 11. End-of-day Behavior
At zero:

1. Enter `overtime`.
2. Apply configured overtime appearance.
3. Show a notification if enabled.
4. Play a sound if enabled.
5. Show an end-of-day view if enabled.

The overtime timer may continue after dismissing the popup.
## 12. Views and Themes
Views consume application state but must not own workday logic.
```text
app/views/
└── default/
    ├── SetupView.svelte
    ├── TimerView.svelte
    └── EndOfDayView.svelte
```
Future alternatives may be added:
```text
app/views/
├── default/
├── minimal/
└── ...
```
A different view/theme must consume the same workday state and configuration without changing timer logic.

A plugin theme system may be added later but is not part of the MVP.
## 13. Platform-specific Code
Generic platform functionality may eventually live in:
```text
core/platform/
```
Touchgrass-specific platform behavior may live in:
```text
app/platform/
```
Examples: desktop workday overlay, window placement, or mobile-specific presentation.

Do not create unused platform abstractions before they are needed.
## 14. Project Structure
```text
touchgrass/
├── touchgrass.toml
├── src/
│   ├── main.ts
│   ├── core/
│   │   ├── time/
│   │   │   ├── CountdownTimer.ts
│   │   │   ├── Duration.ts
│   │   │   └── LocalTimeFormatter.ts
│   │   └── ...
│   └── app/
│       ├── App.svelte
│       ├── config/
│       │   ├── config.ts
│       │   └── types.ts
│       ├── modules/
│       │   └── workday/
│       │       ├── Workday.ts
│       │       ├── WorkdayTimer.ts
│       │       └── persistence/
│       │           ├── WorkdayPersistence.ts
│       │           ├── WorkdayPersistenceSerializer.ts
│       │           └── LocalStorageWorkdayPersistence.ts
│       ├── platform/
│       │   └── ...
│       ├── views/
│       │   └── default/
│       │       ├── SetupView.svelte
│       │       ├── TimerView.svelte
│       │       └── EndOfDayView.svelte
│       └── styles.css
├── src-tauri/
│   ├── src/
│   │   ├── main.rs
│   │   └── lib.rs
│   ├── capabilities/
│   ├── icons/
│   ├── build.rs
│   ├── Cargo.toml
│   └── tauri.conf.json
├── package.json
├── vite.config.ts
├── tsconfig.json
├── README.md
├── SPEC.md
└── LICENSE
```
`main.ts` is only the Svelte/Vite bootstrap entry point.

Directories represented by `...` should only be created when they contain real code.
## 15. Privacy and Performance
The MVP should:

- operate locally,
- require no network connection,
- send no telemetry by default,
- collect no keyboard/mouse/application usage,
- use negligible CPU while idle,
- update the timer no more frequently than necessary.
## 16. MVP Acceptance Criteria
- [ ] Runs on Windows.
- [ ] Runs on Linux.
- [ ] Can launch automatically at desktop login.
- [ ] Setup defaults to current local time and 8 hours.
- [ ] Start time and duration are editable.
- [ ] Start creates a workday.
- [ ] Close exits without starting.
- [ ] Desktop timer appears in configured position.
- [ ] Timer stays above normal windows when configured.
- [ ] Timer uses absolute timestamps.
- [ ] Timer enters `working`, `ending`, and `overtime` from configuration.
- [ ] State appearance comes from `touchgrass.toml`.
- [ ] No timer-state color is hard-coded in timer logic.
- [ ] Overtime counts upward when configured.
- [ ] End-of-day notification and popup work when enabled.
- [ ] Active workdays survive application restart.
- [ ] Views do not own workday-state logic.
- [ ] Workday logic is not tied to desktop presentation.

Android is not required for the MVP, but the architecture must not prevent future Android support.
## 17. Design Rules
1. Keep the codebase small.
2. Do not create abstractions before they are needed.
3. `core/` stays application-independent.
4. `app/` contains touchgrass-specific behavior.
5. Workday logic lives in `app/modules/workday/`.
6. Views consume state; they do not determine domain state.
7. Platform presentation stays outside workday logic.
8. Timer states are semantic, not visual.
9. Runtime behavior comes from `touchgrass.toml`.
10. Future views/themes must be replaceable without rewriting workday logic.
