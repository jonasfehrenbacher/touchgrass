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

## References

- [Rust documentation](https://www.rust-lang.org/learn)
- [Cargo book](https://doc.rust-lang.org/cargo/)
- [Tauri Rust side](https://tauri.app/develop/calling-rust/)
