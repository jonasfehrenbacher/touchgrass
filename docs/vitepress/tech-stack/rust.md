# Rust

## Role In touchgrass

Rust is used for the native Tauri side of the application. It handles Tauri startup and native integration.

Rust should stay focused on operating-system capabilities. Workday logic belongs in TypeScript unless a feature specifically requires native code.

## Where It Lives

- `src-tauri/Cargo.toml`
- `src-tauri/Cargo.lock`
- `src-tauri/build.rs`
- `src-tauri/src/lib.rs`
- `src-tauri/src/main.rs`

## How We Use It

Use Rust for:

- Tauri command implementations,
- plugin setup,
- native configuration loading,
- operating-system integration,
- desktop packaging support.

Keep Rust commands small and explicit. Return clear errors that the frontend can handle.

## Common Commands

From the repo root:

```bash
npm run tauri -- dev
npm run tauri -- build
```

From `src-tauri/`:

```bash
cargo check
cargo build
```

## Used Features

### Cargo Package

Rust code lives in a Cargo package under `src-tauri/`. Cargo reads `Cargo.toml`, resolves dependencies into `Cargo.lock`, and builds the native side of the app.

Further reading: [Cargo book](https://doc.rust-lang.org/cargo/)

### Rust 2021 Edition

The Tauri package uses the Rust 2021 edition as configured in `src-tauri/Cargo.toml`. The edition controls language compatibility rules for the crate.

Further reading: [Rust edition guide](https://doc.rust-lang.org/edition-guide/)

### Tauri Commands

Rust functions annotated with `#[tauri::command]` can be called from the frontend through IPC. touchgrass currently uses this pattern for `get_config`.

Further reading: [Tauri calling Rust](https://tauri.app/develop/calling-rust/)

### Result Errors

Native commands should return `Result<T, String>` or another clear error shape so the frontend can handle failures explicitly.

Further reading: [Rust error handling](https://doc.rust-lang.org/book/ch09-00-error-handling.html)

### Serde Data

Data crossing the Tauri IPC boundary must be serializable. Rust structs returned to the frontend should derive Serde traits when needed.

Further reading: [Serde derive](https://serde.rs/derive.html)

### rustdoc

Rust API documentation can be generated separately with `cargo doc`. VitePress can link to that generated site later instead of trying to embed it.

Further reading: [rustdoc book](https://doc.rust-lang.org/stable/rustdoc/)

## References

- [Rust documentation](https://www.rust-lang.org/learn)
- [Cargo book](https://doc.rust-lang.org/cargo/)
- [Tauri Rust side](https://tauri.app/develop/calling-rust/)
