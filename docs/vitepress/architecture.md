# Architecture

This project uses **Tauri** and Tauri runs **Rust** for its backend. Furthermore this Tauri app uses for its frontend flavor **Vite** as build system for **Svelte** and **TypeScript**.

## Build Flow

In development, Tauri starts Vite, then opens a native desktop window pointed at Vite's dev server.

In production, Vite writes static frontend files to `dist/`, then Tauri packages those files into the desktop app.

**Development**

```text
npm run tauri -- dev
-> Tauri CLI reads src-tauri/tauri.conf.json
-> Tauri runs npm run dev from beforeDevCommand
-> Vite reads vite.config.ts
-> Vite compiles src/main.ts and Svelte files
-> Cargo compiles src-tauri Rust code
-> Tauri opens a desktop window pointed at http://localhost:1420
```

**Production**

```text
npm run tauri -- build
-> Tauri CLI reads src-tauri/tauri.conf.json
-> Tauri runs npm run build from beforeBuildCommand
-> Vite writes static frontend files to dist/
-> Cargo builds the native app
-> Tauri bundles the native app plus frontend files
```

## Core and App

touchgrass is split into application-independent helpers and touchgrass-specific application code.

```text
src/
├── core/
└── app/
```

### Dependency Direction

::: warning
`core/` must not depend on `app/`. Keep touchgrass-specific concepts out of reusable helpers.
:::

Application code may depend on core code:

```text
app/ -> core/
```

Core code must not depend on application code. This keeps reusable helpers free from touchgrass concepts such as workdays, timer states, views, and configuration.

### Core

`src/core/` contains generic code that could be useful outside touchgrass.

The current core area is focused on time helpers such as durations, countdown calculations, and local time formatting. Core code must stay independent of platform behavior, Svelte views, Tauri APIs, and touchgrass-specific configuration.

### App

`src/app/` contains touchgrass-specific behavior:

- configuration handling,
- workday state,
- views,
- themes,
- desktop integration.

Workday logic belongs in `src/app/modules/workday/`. Views consume workday state, but they do not own timer calculations, persistence rules, or state transitions.

## Modules

::: info
The workday timer uses absolute timestamps so it remains correct after sleep, suspension, stalls, or restart.
:::

A module groups one touchgrass application concern under `src/app/modules/`.

Modules own application-specific state and rules. They expose state or operations that views can consume, but they do not depend on a specific view implementation.

The current main module is `workday`. It owns the rules for a working day:

- start and end time,
- configured duration,
- active workday state,
- remaining time,
- overtime,
- semantic timer states.

Timer calculations use absolute timestamps. A decrementing counter is never the source of truth.

## Views

Views are presentation code. They render setup, timer, and end-of-day UI based on application state.

Platform-specific presentation stays outside the shared workday logic. Desktop behavior such as always-on-top windows, positioning, notifications, and startup integration should not leak into core timer calculations.

## Native Boundary

Tauri provides the native desktop shell and platform integration. Rust is used for Tauri/native behavior, not for duplicating frontend workday rules.

The frontend is responsible for the user interface and touchgrass application state. Native code should expose only the platform capabilities the app needs.

## Configuration

Runtime behavior comes from `touchgrass.toml` where specified. Colors, thresholds, durations, messages, and behavior toggles should be read from configuration instead of duplicated as hard-coded application constants.

Configuration is grouped by concern:

- `state.*` mirrors the app's states — `setup`, `timer`, `overtime`, `end_of_day`.
- `system.*` mirrors native integration — `autostart`, and end-of-day effects (`notification`, `sound`).

The timer counts **down** only; its `tiers` (`working`, `ending`) are color
thresholds selected by remaining-time ratio. Reaching zero is the timer's
terminal condition. **Overtime is a separate state**, not a timer tier — it owns
its own count-up behavior (`count_up`) and color (`text_color`).
