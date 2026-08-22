# Tauri IPC

::: warning
Do not move workday calculations into Rust just because IPC exists. Use Rust for native capabilities.
:::

Tauri IPC is the boundary between the Svelte frontend and the native Rust side of touchgrass.

Use IPC only for capabilities that require native access. Keep workday rules, timer calculations, and view state in the frontend application code unless there is a concrete platform reason to move them.

## Current Command

The Rust side currently exposes one command:

```rust
get_config()
```

This command loads `touchgrass.toml` and returns the typed application configuration to the frontend.

## Frontend Call Shape

Frontend code calls Tauri commands through `invoke`:

```ts
import { invoke } from "@tauri-apps/api/core";

const config = await invoke("get_config");
```

In application code, prefer wrapping direct `invoke` calls in a small touchgrass-specific API module. Views should consume typed application state instead of calling native commands directly.

## Boundary Rules

IPC commands should be small and explicit.

Good candidates for IPC:

- loading runtime configuration,
- enabling autostart,
- showing native notifications,
- controlling desktop window behavior,
- accessing platform APIs that are unavailable in the webview.

Poor candidates for IPC:

- calculating remaining work time,
- deciding `working`, `ending`, or `overtime`,
- formatting ordinary UI text,
- storing view-only state,
- duplicating logic already owned by TypeScript modules.

## Error Handling

Rust commands should return clear errors that the frontend can display or handle:

```rust
Result<T, String>
```

The frontend should treat IPC calls as fallible. Native access can fail because of invalid configuration, missing permissions, unsupported platforms, or operating system behavior.

## Naming

::: danger
Avoid broad IPC commands such as `run_action`. Native commands should expose specific capabilities with clear inputs and outputs.
:::

Use command names that describe a specific native capability:

```text
get_config
enable_autostart
show_end_of_day_notification
set_timer_window_position
```

Avoid broad command names such as `run_action` or `handle_event`. Broad commands hide platform behavior and make the frontend/native contract harder to understand.

## Direction

The frontend requests native capabilities through IPC. Rust should not own touchgrass workday state unless a future requirement makes that necessary.

This keeps the main application logic testable and independent from desktop-specific behavior.
