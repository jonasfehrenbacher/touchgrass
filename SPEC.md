# touchgrass — Software Specification
## 1. Overview
**touchgrass** is a lightweight desktop application that helps users stop working when their planned workday ends.

It starts with the operating system, asks the user to confirm the current start time and work duration, then shows a small always-visible countdown. After zero, the timer enters overtime and counts upward.

> Your workday has an end. touchgrass makes sure you notice it.
## 2. Goals
- Start automatically with the operating system.
- Default start time to the current local time.
- Default duration to the value configured in `state.setup.default_duration_seconds`.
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
theme = "dark"

[themes.dark]
background_color = "rgba(39, 39, 42, 0.95)"
text_color = "rgba(244, 244, 245, 1)"
muted_text_color = "rgba(161, 161, 170, 1)"
primary_color = "rgba(134, 239, 172, 1)"
primary_text_color = "rgba(20, 83, 45, 1)"
border_color = "rgba(82, 82, 91, 1)"
input_background_color = "rgba(24, 24, 27, 0.96)"
danger_color = "rgba(252, 165, 165, 1)"

[state.setup]
# Workday duration presented by the setup screen, in seconds.
default_duration_seconds = 30480
position = "center"
always_on_top = true
milky_glass = true

[state.timer]
position = "bottom-left"
always_on_top = true
show_seconds = true
milky_glass = true
background_color = "rgba(18, 18, 18, 0.94)"

[state.waiting_for_start]
position = "bottom-left"
always_on_top = true
show_seconds = true
milky_glass = true
text_color = "rgba(244, 244, 245, 1)"
muted_text_color = "rgba(161, 161, 170, 1)"
background_color = "rgba(18, 18, 18, 0.94)"

[[state.timer.tiers]]
min_remaining_ratio = 0.5
text_color = "rgba(34, 197, 94, 1)"

[[state.timer.tiers]]
min_remaining_ratio = 0.0
text_color = "rgba(249, 115, 22, 1)"

[state.overtime]
count_up = true
text_color = "rgba(244, 63, 94, 1)"
background_color = "rgba(18, 18, 18, 0.94)"
position = "bottom-left"
always_on_top = true
milky_glass = true

[state.end_of_day]
show_popup = true
message = "Touch grass."
position = "center"
always_on_top = true
milky_glass = true

[system.autostart]
enabled = true

[system.end_of_day]
notification = true
sound = true
sound_volume = 0.2
```
Duration uses seconds:
```toml
# Workday duration is in seconds.
default_duration_seconds = 30480
```

Rules:

- Missing optional values use defaults.
- Invalid explicit values produce a clear error.
- Duration must be greater than zero.
- State ratios must be between `0.0` and `1.0`.
- Timer tiers must define at least one tier.
- Theme names must not be empty and selected themes must exist.
- Colors must be valid `rgba(red, green, blue, alpha)`, `#RRGGBB`, or `#RRGGBBAA` values.
- End-of-day sound volume must be between `0.0` and `1.0`.
- Waiting-for-start, timer, overtime, and end-of-day presentation must come from their own `state.*` configuration sections.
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
5. Show the appropriate active workday state.

Custom start times may be in the past, present, or future:

- Past start time: valid. The workday is treated as already started, and elapsed/remaining time is calculated from the selected start time.
- Present start time: valid. The workday enters the running timer immediately.
- Future start time: valid. The workday enters `waitingForStart` until the selected start time is reached.
- If the selected start time plus duration has already passed, the workday enters the same end-of-day/overtime path used for expired restored workdays.

Pressing **Close** exits without starting a workday.
## 7. Workday Module
The primary application module is:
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
```
`Workday.ts` owns the workday data shape, start, end-time calculation, active state, and finish behavior.

`WorkdayTimer.ts` owns remaining time, overtime, waiting-until-start time, and semantic timer state. It must contain no UI code, hard-coded colors, or platform-specific presentation.

`WorkdaySession.ts` owns workday-state transitions and creates view-ready render state for the app layer.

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
Before the start time, the workday is active but the work timer has not started:
```text
waiting = start_time - current_time
```
The normal work countdown must not include waiting time before `start_time`.
## 9. Workday Session States
The session flow is:
```text
setup -> waitingForStart -> running -> endOfDayPrompt -> overtime
```
`waitingForStart` is used only when the selected start time is in the future. It persists the same active workday data as a running workday, so restart recovery can derive the correct state from timestamps.

On restore:

- `current_time < start_time` restores to `waitingForStart`.
- `start_time <= current_time < end_time` restores to `running`.
- `current_time >= end_time` restores to `overtime`, with the end-of-day popup treated as already shown.

The waiting-for-start view shows a compact pill in the configured position. It must show the absolute start time as the primary value and the time until start as smaller secondary text. User-facing wording belongs in translations, not `touchgrass.toml`; `state.waiting_for_start` owns visual presentation and window behavior.
## 10. Timer States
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
## 11. Presentation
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
## 12. End-of-day Behavior
At zero:

1. Enter `overtime`.
2. Apply configured overtime appearance.
3. Show a notification if enabled.
4. Play a sound if enabled.
5. Show an end-of-day view if enabled.

The overtime timer may continue after dismissing the popup.
## 13. Views and Themes
Views consume application state but must not own workday logic.
```text
app/views/
└── default/
    ├── EarlyFinishView.svelte
    ├── SetupView.svelte
    ├── WaitingForStartView.svelte
    ├── TimerView.svelte
    ├── OvertimeView.svelte
    ├── ErrorPopup.svelte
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
## 14. Platform-specific Code
Generic platform functionality may eventually live in:
```text
core/platform/
```
Touchgrass-specific platform behavior may live in:
```text
app/desktop/
```
Examples: desktop workday overlay, window placement, or mobile-specific presentation.

Do not create unused platform abstractions before they are needed.

## 15. Release Versioning
The current stable application release is `1.0.0`.

Version metadata must stay aligned across:

- `package.json`
- `package-lock.json`
- `src-tauri/Cargo.toml`
- `src-tauri/Cargo.lock`
- `src-tauri/tauri.conf.json`

Tauri bundle artifact names use the version from `src-tauri/tauri.conf.json`.

## 16. Project Structure
```text
touchgrass/
├── touchgrass.toml
├── src/
│   ├── main.ts
│   ├── core/
│   │   ├── state/
│   │   ├── time/
│   │   │   ├── CountdownTimer.ts
│   │   │   ├── Duration.ts
│   │   │   └── LocalTimeFormatter.ts
│   │   └── ...
│   └── app/
│       ├── App.svelte
│       ├── config.ts
│       ├── desktop/
│       ├── modules/
│       │   └── workday/
│       │       ├── SetupInputParser.ts
│       │       ├── Workday.ts
│       │       ├── WorkdaySession.ts
│       │       ├── WorkdayTimer.ts
│       │       └── persistence/
│       │           ├── LocalStorageWorkdayPersistence.ts
│       │           ├── TauriStoreWorkdayPersistence.ts
│       │           ├── WorkdayPersistence.ts
│       │           └── WorkdayPersistenceSerializer.ts
│       ├── views/
│       │   └── default/
│       │       ├── EarlyFinishView.svelte
│       │       ├── EndOfDayView.svelte
│       │       ├── ErrorPopup.svelte
│       │       ├── OvertimeView.svelte
│       │       ├── RunTimerView.svelte
│       │       ├── SetupView.svelte
│       │       ├── WaitingForStartView.svelte
│       │       └── TimerView.svelte
│       └── styles.css
├── src-tauri/
│   ├── src/
│   │   ├── config.rs
│   │   ├── lib.rs
│   │   ├── logger.rs
│   │   ├── main.rs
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
## 17. Privacy and Performance
The MVP should:

- operate locally,
- require no network connection,
- send no telemetry by default,
- collect no keyboard/mouse/application usage,
- use negligible CPU while idle,
- update the timer no more frequently than necessary.
## 18. MVP Acceptance Criteria
- [x] Runs on Windows.
- [x] Runs on Linux.
- [x] Can launch automatically at desktop login.
- [x] Setup defaults to current local time and configured duration.
- [x] Start time and duration are editable.
- [x] Start creates a workday.
- [x] Close exits without starting.
- [x] Desktop timer appears in configured position.
- [x] Timer stays above normal windows when configured.
- [x] Timer uses absolute timestamps.
- [x] Timer enters `working`, `ending`, and `overtime` from configuration.
- [x] State appearance comes from `touchgrass.toml`.
- [x] No timer-state color is hard-coded in timer logic.
- [x] Overtime counts upward when configured.
- [x] End-of-day notification and popup work when enabled.
- [x] Active workdays survive application restart.
- [x] Views do not own workday-state logic.
- [x] Workday logic is not tied to desktop presentation.

Android is not required for the MVP, but the architecture must not prevent future Android support.
## 19. Post-MVP Acceptance Criteria
- [ ] Custom setup start times in the past are accepted.
- [ ] Custom setup start times in the future enter `waitingForStart`.
- [ ] The waiting-for-start pill uses `state.waiting_for_start` presentation configuration.
- [ ] The waiting-for-start pill shows the absolute start time and a smaller countdown until start.
- [ ] The normal work countdown starts only once `current_time >= start_time`.
- [ ] Restore derives `waitingForStart`, `running`, or `overtime` from absolute timestamps.

## 20. Design Rules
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
