# Tauri 2

## Role In touchgrass

Tauri provides the native desktop shell for touchgrass. It creates the desktop window, loads the frontend into the operating-system WebView, exposes native capabilities through IPC, and builds desktop packages.

Tauri is not the UI framework. Svelte owns the interface, and Vite serves and builds the frontend.

## Where It Lives

- `src-tauri/`
- `src-tauri/tauri.conf.json`
- `src-tauri/src/lib.rs`
- `src-tauri/src/main.rs`
- `src-tauri/capabilities/`

## How We Use It

Use Tauri for native integration:

- desktop window behavior,
- autostart,
- notifications,
- configuration loading,
- platform-specific capabilities.

Do not put workday rules or timer calculations in Tauri unless a concrete native requirement makes that necessary.

## Common Commands

```bash
npm run tauri -- dev
npm run tauri -- build
```

## Used Features

### Desktop Shell

Tauri 2 creates the native desktop application and loads the frontend into the system WebView. In touchgrass, this is the boundary between the Svelte app and the operating system.

Further reading: [Tauri architecture](https://tauri.app/concept/architecture/)

### App Configuration

Tauri reads `src-tauri/tauri.conf.json` for app metadata, window settings, dev server settings, and bundle configuration.

Further reading: [Tauri configuration](https://tauri.app/reference/config/)

### Commands And IPC

Tauri 2 commands expose Rust functions to the frontend. touchgrass currently uses this for `get_config`, which loads `touchgrass.toml` from the native side.

Further reading: [Calling Rust from the frontend](https://tauri.app/develop/calling-rust/)

### Capabilities

Tauri 2 uses capabilities to control which windows can access which permissions. touchgrass keeps the default capability in `src-tauri/capabilities/default.json`.

Further reading: [Tauri security capabilities](https://tauri.app/security/capabilities/)

## References

- [Tauri documentation](https://tauri.app/)
- [Tauri commands](https://tauri.app/develop/calling-rust/)
