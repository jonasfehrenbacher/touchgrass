# Rust In touchgrass

Rust is the native/backend language used by Tauri.

This document is for a developer who has not worked with Rust before and needs to understand the Rust side of this project. It is not a full Rust tutorial. It focuses on the Rust concepts that matter for maintaining and extending the current Tauri 2 app.

The current Rust code is intentionally small. There are no custom Tauri commands, no Rust-side application state, no custom Rust error types, no async Rust code, and no registered Tauri plugins yet. Those areas are still important because they are the normal way future native integration will be added.

## What Rust Does In This Project

touchgrass uses this stack:

| Part | Role |
| --- | --- |
| Svelte | UI components rendered in the app window. |
| TypeScript | Frontend logic and typed frontend modules. |
| Vite | Frontend development server and frontend build tool. |
| Tauri | Native desktop application framework and frontend/native bridge. |
| Rust | Native backend code under `src-tauri/`, built by Cargo. |

The flow is:

```text
Svelte/TypeScript frontend -> Tauri WebView -> Rust/Tauri shell -> operating system
```

In the current repo, Rust only starts the Tauri application:

- `src-tauri/src/main.rs` is the native executable entrypoint.
- `src-tauri/src/lib.rs` creates the Tauri builder and runs the app.
- `src-tauri/build.rs` runs Tauri's build integration.

The current Rust side does not contain workday logic. Per `SPEC.md`, workday logic belongs in frontend TypeScript under `src/app/modules/workday/` unless native integration is required. Rust should be used for Tauri/native integration: windows, startup integration, notifications, plugins, permissions, filesystem access, or other OS-backed behavior.

## Rust Project Structure

The native project lives under:

```text
src-tauri/
+-- Cargo.lock
+-- Cargo.toml
+-- build.rs
+-- capabilities/
|   `-- default.json
+-- icons/
+-- src/
|   +-- lib.rs
|   `-- main.rs
`-- tauri.conf.json
```

Important files:

| File | Purpose |
| --- | --- |
| `src-tauri/Cargo.toml` | Rust package metadata, library settings, Rust dependencies, and build dependencies. |
| `src-tauri/Cargo.lock` | Exact resolved Rust dependency versions. Commit this for an application. |
| `src-tauri/build.rs` | Build script. It currently calls `tauri_build::build()`. |
| `src-tauri/src/main.rs` | Executable entrypoint. It calls `touchgrass_lib::run()`. |
| `src-tauri/src/lib.rs` | Library entrypoint. It builds and runs Tauri. |
| `src-tauri/tauri.conf.json` | Tauri app configuration: window, app id, dev server, frontend dist, bundle icons. |
| `src-tauri/capabilities/default.json` | Tauri permission capability for the `main` window. |
| `src-tauri/gen/` | Generated Tauri schemas. Do not normally edit manually. |
| `src-tauri/target/` | Cargo build output. Do not edit manually. |

Current `main.rs`:

```rust
fn main() {
    touchgrass_lib::run()
}
```

Current `lib.rs`:

```rust
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .run(tauri::generate_context!())
        .expect("failed to run touchgrass");
}
```

Where to add backend functionality later:

- Add small command functions under `src-tauri/src/lib.rs` only while the Rust side is tiny.
- Once there is more than one or two commands, add Rust modules under `src-tauri/src/`, for example `commands.rs`, and register their commands from `lib.rs`.
- Keep touchgrass workday rules in `src/app/modules/workday/` unless a feature specifically needs native APIs.
- Do not add new Rust layers before there is real code to put in them.

## Cargo And Dependencies

Cargo is Rust's package manager and build tool. It is roughly the Rust equivalent of npm plus a compiler driver.

Common commands from the repo root:

```bash
npm run tauri -- dev
npm run tauri -- build
```

Rust-only commands can be run from `src-tauri/`:

```bash
cargo check
cargo build
cargo run
```

Use `cargo check` for a fast compiler/type check. Use `cargo build` to compile the Rust side. The normal app command remains `npm run tauri -- dev` because it starts both Vite and Tauri.

The current `Cargo.toml`:

```toml
[package]
name = "touchgrass"
version = "0.1.0"
description = "A lightweight desktop app that helps users stop working when their workday ends."
authors = ["touchgrass contributors"]
edition = "2021"

[lib]
name = "touchgrass_lib"
crate-type = ["staticlib", "cdylib", "rlib"]

[build-dependencies]
tauri-build = { version = "2", features = [] }

[dependencies]
tauri = { version = "2", features = [] }
serde = { version = "1", features = ["derive"] }
serde_json = "1"
```

Important crates:

| Crate | Purpose |
| --- | --- |
| `tauri` | Runtime framework for creating the native app and connecting frontend to Rust. |
| `tauri-build` | Build-time integration used from `build.rs`. |
| `serde` | Serialization and deserialization. Needed when Rust data crosses the Tauri boundary. |
| `serde_json` | JSON support used by Tauri and future command data. |

Rust dependencies are called crates. They are listed in `Cargo.toml`, resolved into exact versions in `Cargo.lock`, and downloaded/compiled by Cargo. npm dependencies are listed in `package.json` and installed into `node_modules/`. The two dependency systems are separate.

Features are opt-in crate options. This project currently enables `serde`'s `derive` feature so Rust structs can use `#[derive(Serialize, Deserialize)]`. Tauri and `tauri-build` currently have empty feature lists.

## Basic Rust Syntax Used Here

### Functions

Rust functions use `fn`:

```rust
fn main() {
    touchgrass_lib::run()
}
```

Return types come after `->`:

```rust
fn answer() -> i32 {
    42
}
```

The final expression can be returned without `return` if it does not end with a semicolon.

### `let` And `let mut`

Variables are immutable by default:

```rust
let name = "touchgrass";
```

Use `mut` when a value must change:

```rust
let mut count = 0;
count += 1;
```

Prefer immutable `let` unless mutation is necessary.

### Types

Rust is statically typed. The compiler often infers types:

```rust
let port = 1420;
```

You can write the type explicitly:

```rust
let port: u16 = 1420;
```

Common types:

| Type | Meaning |
| --- | --- |
| `bool` | `true` or `false`. |
| `i32`, `i64` | Signed integers. |
| `u32`, `u64` | Unsigned integers. |
| `f64` | Floating point number. |
| `String` | Owned, growable string. |
| `&str` | Borrowed string slice. |
| `Vec<T>` | Growable list of values of type `T`. |
| `Option<T>` | Either `Some(value)` or `None`. |
| `Result<T, E>` | Either `Ok(value)` or `Err(error)`. |

### Structs

A `struct` groups fields into one type:

```rust
struct TimerConfig {
    always_on_top: bool,
    show_seconds: bool,
}
```

Future Tauri command request/response objects will commonly be structs.

### Enums

An `enum` represents one of several variants:

```rust
enum TimerState {
    Working,
    Ending,
    Overtime,
}
```

Rust enums are often used with `match`.

### `impl`

An `impl` block adds functions to a type:

```rust
impl TimerConfig {
    fn default_overlay() -> Self {
        Self {
            always_on_top: true,
            show_seconds: true,
        }
    }
}
```

`Self` means the type currently being implemented.

### `match`

`match` handles all variants of an enum-like value:

```rust
match maybe_label {
    Some(label) => println!("{label}"),
    None => println!("no label"),
}
```

Rust checks that matches are exhaustive.

### `if let`

Use `if let` when only one pattern matters:

```rust
if let Some(label) = maybe_label {
    println!("{label}");
}
```

### `Option<T>`

`Option<T>` replaces many uses of `null`:

```rust
let maybe_window_title: Option<String> = Some("touchgrass".to_string());
```

You must handle both cases:

```rust
match maybe_window_title {
    Some(title) => println!("{title}"),
    None => println!("missing title"),
}
```

### `Result<T, E>`

`Result<T, E>` is used for operations that can fail:

```rust
fn validate_name(name: String) -> Result<String, String> {
    if name.trim().is_empty() {
        return Err("name must not be empty".to_string());
    }

    Ok(name)
}
```

Tauri commands usually return `Result<SuccessType, ErrorType>`.

### `Vec<T>`

`Vec<T>` is a growable list:

```rust
let labels: Vec<String> = vec!["working".to_string(), "ending".to_string()];
```

### `String` And `&str`

`String` owns text. `&str` borrows text. This is important enough to get its own section below.

## Ownership, Borrowing, And References

Ownership is Rust's biggest difference from TypeScript.

Each value has one owner. When the owner goes out of scope, Rust frees the value. This is how Rust avoids a garbage collector while still preventing many memory bugs.

```rust
let title = String::from("touchgrass");
let moved_title = title;
```

After this, `moved_title` owns the string. `title` can no longer be used because the value moved.

Borrowing lets code use a value without taking ownership:

```rust
fn print_title(title: &String) {
    println!("{title}");
}

let title = String::from("touchgrass");
print_title(&title);
println!("{title}");
```

`&String` is a shared reference. The function can read the string, but it does not own it.

Mutable borrowing uses `&mut T`:

```rust
fn add_suffix(title: &mut String) {
    title.push_str(" timer");
}

let mut title = String::from("touchgrass");
add_suffix(&mut title);
```

Rust allows many shared borrows or one mutable borrow at a time. This prevents data races and accidental mutation while another part of the code is reading the same value.

Cloning creates a separate owned copy:

```rust
let title = String::from("touchgrass");
let copied_title = title.clone();
```

Use `.clone()` when an API needs owned data and borrowing is not enough. Do not clone by default to silence compiler errors. First ask whether the function can accept a reference.

Common compiler errors:

- "use of moved value" means ownership was transferred earlier.
- "cannot borrow as mutable" means the value was not declared with `mut`, or another borrow conflicts.
- "borrowed value does not live long enough" means a reference would outlive the value it points to.

In this project, these will most often appear when adding command arguments, shared state, or strings returned to the frontend.

## `String` Vs `&str`

Rust has two common string types:

| Type | Meaning | Typical use |
| --- | --- | --- |
| `String` | Owned, heap-allocated, growable text. | Store text, return text, accept command input from Tauri. |
| `&str` | Borrowed view into string data. | Function parameters, string literals, read-only text. |

String literals are `&str`:

```rust
let message = "Touch grass.";
```

Owned strings are `String`:

```rust
let message = "Touch grass.".to_string();
```

You will see `.to_string()` or `.to_owned()` when code needs to turn borrowed text into owned text:

```rust
Err("duration must be greater than zero".to_string())
```

You will see `.clone()` when code already has a `String` and needs another owned copy:

```rust
let second_copy = message.clone();
```

For function parameters, prefer `&str` when the function only reads text:

```rust
fn is_blank(value: &str) -> bool {
    value.trim().is_empty()
}
```

For Tauri command arguments and return values, `String` is common because values cross the IPC boundary and must be owned.

## Error Handling

Rust does not use exceptions for normal recoverable errors. It uses `Result<T, E>`:

```rust
Result<T, E>
```

Meaning:

- `Ok(value)` means success.
- `Err(error)` means failure.

Example:

```rust
fn parse_duration(value: i64) -> Result<i64, String> {
    if value <= 0 {
        return Err("duration must be greater than zero".to_string());
    }

    Ok(value)
}
```

The `?` operator returns early if a result is an error:

```rust
fn read_duration(value: i64) -> Result<i64, String> {
    let duration = parse_duration(value)?;
    Ok(duration)
}
```

This is similar to:

```rust
fn read_duration(value: i64) -> Result<i64, String> {
    let duration = match parse_duration(value) {
        Ok(duration) => duration,
        Err(error) => return Err(error),
    };

    Ok(duration)
}
```

The current repo does not define custom Rust errors yet. For early Tauri commands, returning `Result<T, String>` is simple and works because strings can be serialized back to the frontend.

A future command error flow would be:

```text
Rust command returns Err("message")
-> Tauri serializes the error
-> TypeScript invoke(...) rejects
-> Svelte/TypeScript catches and displays/logs the error
```

Example frontend handling:

```ts
import { invoke } from '@tauri-apps/api/core';

try {
  const value = await invoke<string>('example_command');
  console.log(value);
} catch (error) {
  console.error('Rust command failed', error);
}
```

## Tauri Commands

Tauri commands are Rust functions exposed to the frontend through IPC.

The current project does not define any `#[tauri::command]` functions and the frontend does not call `invoke()` yet. The command pattern is still central for future native features.

The complete flow is:

```text
Svelte/TypeScript -> invoke() -> Tauri IPC -> Rust command -> result -> frontend
```

A future command would look like:

```rust
#[tauri::command]
fn app_version() -> String {
    env!("CARGO_PKG_VERSION").to_string()
}
```

Command with validation:

```rust
#[tauri::command]
fn validate_duration(duration: i64) -> Result<i64, String> {
    if duration <= 0 {
        return Err("duration must be greater than zero".to_string());
    }

    Ok(duration)
}
```

Commands must be registered in the Tauri builder:

```rust
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![app_version, validate_duration])
        .run(tauri::generate_context!())
        .expect("failed to run touchgrass");
}
```

Frontend call:

```ts
import { invoke } from '@tauri-apps/api/core';

const version = await invoke<string>('app_version');
const duration = await invoke<number>('validate_duration', { duration: 8 });
```

Command arguments are matched by name. In the example above, the Rust parameter is `duration`, so the TypeScript call passes `{ duration: 8 }`.

Return values must be serializable. Errors must also be representable across the IPC boundary. `String` errors are the simplest starting point.

## Serialization

Data crossing between TypeScript and Rust must be serialized. Tauri uses Serde for Rust-side serialization/deserialization.

The project already depends on:

```toml
serde = { version = "1", features = ["derive"] }
serde_json = "1"
```

`Serialize` lets Rust values be sent to the frontend. `Deserialize` lets Rust values be created from frontend input.

Future command data might look like:

```rust
use serde::{Deserialize, Serialize};

#[derive(Debug, Deserialize)]
struct StartWorkdayRequest {
    start_time: String,
    duration: i64,
    duration_unit: String,
}

#[derive(Debug, Serialize)]
struct StartWorkdayResponse {
    end_time: String,
}
```

The TypeScript side needs compatible types:

```ts
interface StartWorkdayRequest {
  start_time: string;
  duration: number;
  duration_unit: string;
}

interface StartWorkdayResponse {
  end_time: string;
}
```

Rust and TypeScript types are separate. Keeping field names and value shapes aligned is the developer's responsibility.

Prefer JSON-compatible command data:

- strings
- numbers
- booleans
- arrays
- objects with serializable fields
- `null` where a Rust `Option<T>` is expected

## Async Rust

The current Rust code has no async functions.

Tauri commands can be async:

```rust
#[tauri::command]
async fn read_native_value() -> Result<String, String> {
    Ok("value".to_string())
}
```

Async Rust uses:

- `async fn` to define a function that returns a future.
- `.await` to wait for another async operation.

Use async for operations that may wait:

- filesystem access where using async APIs
- network calls
- long-running native API calls
- anything that should not block the app's main thread

Do not make code async just because it is a command. Simple validation or quick calculations can stay synchronous.

If a command performs CPU-heavy or blocking work, do not run it directly on the UI-sensitive path. Use Tauri's async facilities or a background task when the need appears.

## Shared Application State

The current project does not use Tauri-managed state.

Tauri state is used when multiple commands need access to the same Rust-side object, such as a service, cache, configuration, or runtime handle.

A future pattern might look like:

```rust
use std::sync::Mutex;
use tauri::State;

struct AppState {
    active_label: Mutex<Option<String>>,
}

#[tauri::command]
fn active_label(state: State<AppState>) -> Option<String> {
    state.active_label.lock().ok()?.clone()
}

pub fn run() {
    tauri::Builder::default()
        .manage(AppState {
            active_label: Mutex::new(None),
        })
        .invoke_handler(tauri::generate_handler![active_label])
        .run(tauri::generate_context!())
        .expect("failed to run touchgrass");
}
```

Concepts:

- `.manage(value)` registers shared state with Tauri.
- `State<T>` gives a command access to that state.
- `Mutex<T>` allows one thread at a time to access mutable data.

Synchronization is necessary because Tauri commands may run concurrently. Rust requires shared mutable state to be protected so data races cannot occur.

Only introduce Rust state when the data truly belongs on the native side. Workday state planned by `SPEC.md` belongs in `src/app/modules/workday/` unless native persistence or OS integration requires Rust.

## Modules And Visibility

Rust modules organize code.

The current `src-tauri/src/` has only:

```text
main.rs
lib.rs
```

If a future file is added, such as `commands.rs`, it must be declared from `lib.rs`:

```rust
mod commands;
```

Then items from that module can be used:

```rust
use commands::app_version;
```

Visibility is private by default.

| Keyword | Meaning |
| --- | --- |
| `pub` | Visible outside the module. |
| `pub(crate)` | Visible anywhere inside this crate, but not to other crates. |
| no keyword | Private to the current module and child modules. |

The current `run` function is public:

```rust
pub fn run() {
    // ...
}
```

It must be public because `main.rs` calls it through the library crate:

```rust
touchgrass_lib::run()
```

To trace where a function or type comes from:

1. Look for a local definition in the same file.
2. Look at `use ...` imports near the top of the file.
3. Look for `mod ...` declarations that connect sibling files.
4. Look in `Cargo.toml` for external crates.

## Traits And Derives

Traits are shared behavior contracts. They are similar to interfaces, but they can also provide default behavior.

`#[derive(...)]` asks the compiler or a crate to generate trait implementations.

Common derives:

```rust
#[derive(Debug, Clone)]
struct Example {
    label: String,
}
```

Meaning:

| Derive | Purpose |
| --- | --- |
| `Debug` | Allows debug formatting with `{:?}`. Useful in logs and compiler diagnostics. |
| `Clone` | Allows `.clone()` to make an owned copy. |
| `Default` | Allows `Type::default()` when a sensible default exists. |
| `Serialize` | Allows sending the value out through Serde/Tauri. |
| `Deserialize` | Allows reading the value from Serde/Tauri input. |

This repo already enables Serde derives in `Cargo.toml`, but the current Rust files do not define any structs using them yet.

## Pattern Matching

Pattern matching is common because Rust makes absence and errors explicit.

For `Option<T>`:

```rust
match maybe_value {
    Some(value) => println!("{value}"),
    None => println!("missing value"),
}
```

For `Result<T, E>`:

```rust
match result {
    Ok(value) => println!("{value}"),
    Err(error) => eprintln!("{error}"),
}
```

`if let` is shorter when only one case matters:

```rust
if let Err(error) = result {
    eprintln!("{error}");
}
```

`while let` is used for loops that continue while a pattern matches:

```rust
while let Some(item) = items.pop() {
    println!("{item}");
}
```

The current project does not use explicit `match`, `if let`, or `while let` in Rust yet.

## Lifetimes

Lifetimes describe how long references are valid.

Most Rust code does not need explicit lifetime annotations because the compiler infers them. The current project does not use explicit lifetimes.

You may see syntax like this in Rust examples or future code:

```rust
fn first<'a>(value: &'a str) -> &'a str {
    value
}
```

`'a` means the returned reference is valid for the same lifetime as the input reference. This prevents returning references to data that has already been freed.

For this project, the practical rule is:

- Return owned data such as `String` from Tauri commands.
- Borrow with `&str` or `&T` inside helper functions when the caller keeps ownership.
- Avoid storing references in structs unless there is a clear reason.

## Concurrency And Thread Safety

The current Rust code does not create threads, background tasks, channels, `Arc`, `Mutex`, or `RwLock`.

These concepts may appear once native state or background work is added:

| Concept | Meaning |
| --- | --- |
| `Send` | A type can be moved to another thread. |
| `Sync` | A type can be safely referenced from multiple threads. |
| `Arc<T>` | Atomic reference-counted ownership shared across threads. |
| `Mutex<T>` | Allows one thread at a time to access mutable data. |
| `RwLock<T>` | Allows many readers or one writer. |
| channel | A queue for sending messages between tasks or threads. |

Tauri commands may run concurrently. If Rust state is shared between commands, use synchronization types instead of plain mutable globals.

Keep concurrency out until there is a real native-side need. The MVP workday timer should use absolute timestamps in the TypeScript workday module, as described by `SPEC.md`.

## Tauri Plugins And Rust

The current Rust builder registers no custom plugins:

```rust
tauri::Builder::default()
    .run(tauri::generate_context!())
    .expect("failed to run touchgrass");
```

The capability file grants only default core permissions:

```json
"permissions": ["core:default"]
```

If a plugin is added later, it will usually be initialized on the builder:

```rust
tauri::Builder::default()
    .plugin(tauri_plugin_example::init())
    .run(tauri::generate_context!())
    .expect("failed to run touchgrass");
```

Plugins often also require:

- a Rust crate in `src-tauri/Cargo.toml`
- a JavaScript package in `package.json`
- permissions in `src-tauri/capabilities/default.json`
- frontend imports from `@tauri-apps/plugin-*`

Do not add plugins unless the feature needs native functionality that is not already available.

## Logging And Debugging

During normal desktop development, run:

```bash
npm run tauri -- dev
```

This starts Vite, compiles Rust through Cargo, opens the native window, and prints Rust/Tauri output in the terminal.

For quick Rust compiler checks:

```bash
cd src-tauri
cargo check
```

Basic debug output:

```rust
println!("debug value");
eprintln!("error value");
```

Use `println!` for temporary standard output and `eprintln!` for temporary error output. Remove noisy debug prints before finishing work unless they are intentionally useful.

The current project does not use a logging crate.

Rust panics show in the terminal. The current `lib.rs` uses:

```rust
.expect("failed to run touchgrass");
```

If `.run(...)` returns an error, the process panics with that message.

For deeper panic debugging, Rust supports backtraces:

```bash
RUST_BACKTRACE=1 npm run tauri -- dev
```

Distinguish these failure types:

| Symptom | Likely area |
| --- | --- |
| Cargo compiler error | Rust code under `src-tauri/`. |
| Vite/Svelte error | Frontend code under `src/`. |
| `invoke(...)` rejected | Rust command returned an error or IPC failed. |
| Missing permission error | Tauri capability/plugin permission issue. |
| Blank app window in dev | Vite dev server or `devUrl` mismatch. |

## Reading Rust Compiler Errors

Rust compiler diagnostics are detailed. Start with the first relevant error, not the last one. Later errors are often caused by the first one.

Common errors likely when this project grows:

### Moved Value

Example:

```rust
let message = String::from("touchgrass");
let owned = message;
println!("{message}");
```

`message` moved into `owned`. Fix by borrowing or cloning:

```rust
let message = String::from("touchgrass");
let owned = message.clone();
println!("{message}");
```

or:

```rust
fn print_message(message: &str) {
    println!("{message}");
}

let message = String::from("touchgrass");
print_message(&message);
println!("{message}");
```

### Borrowed Value Does Not Live Long Enough

This happens when code tries to keep a reference after the original value is gone.

Prefer returning owned values from commands and long-lived structs:

```rust
fn message() -> String {
    "Touch grass.".to_string()
}
```

### Cannot Borrow As Mutable

Example:

```rust
let value = String::from("touchgrass");
value.push_str(" timer");
```

Fix:

```rust
let mut value = String::from("touchgrass");
value.push_str(" timer");
```

If a value is inside `State<T>`, you may need `Mutex<T>` or another synchronization type before it can be mutated safely from commands.

### Mismatched Types

Example:

```rust
fn label() -> String {
    "touchgrass"
}
```

The function promises `String` but returns `&str`. Fix:

```rust
fn label() -> String {
    "touchgrass".to_string()
}
```

### Trait Not Implemented

This often appears when sending custom structs through Tauri:

```text
the trait Serialize is not implemented for ...
```

Add the derive when the type should cross the boundary:

```rust
use serde::Serialize;

#[derive(Serialize)]
struct Response {
    value: String,
}
```

For command input:

```rust
use serde::Deserialize;

#[derive(Deserialize)]
struct Request {
    value: String,
}
```

### Unresolved Import

This means Rust cannot find a module, crate, or item.

Check:

- Is the crate listed in `src-tauri/Cargo.toml`?
- Is the module declared with `mod name;`?
- Is the item marked `pub` if used from another module?
- Is the `use ...` path correct?

## Current Rust Checklist

Current facts:

- Rust entrypoint: `src-tauri/src/main.rs`.
- Tauri builder: `src-tauri/src/lib.rs`.
- Build hook: `src-tauri/build.rs`.
- No custom Tauri commands.
- No frontend `invoke()` calls.
- No Rust-side shared state.
- No custom Rust error types.
- No async Rust.
- No registered Tauri plugins.
- Current Rust dependencies: `tauri`, `serde`, `serde_json`.
- Current build dependency: `tauri-build`.

When adding Rust code, keep the change small and native-specific. The project architecture keeps reusable frontend helpers in `src/core/`, touchgrass behavior in `src/app/`, and native/Tauri integration in `src-tauri/`.
