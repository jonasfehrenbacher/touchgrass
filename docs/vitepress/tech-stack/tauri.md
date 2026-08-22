# Tauri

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

## References

- [Tauri documentation](https://tauri.app/)
- [Tauri commands](https://tauri.app/develop/calling-rust/)
