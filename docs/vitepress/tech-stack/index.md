# Tech Stack

touchgrass is a Tauri desktop app with a Svelte and TypeScript frontend.

| Part | Technology | Role |
| --- | --- | --- |
| Desktop runtime | Tauri 2 | Native app shell, desktop windows, packaging, and native integration. |
| UI | Svelte | Component framework for the frontend interface. |
| Frontend language | TypeScript | Typed frontend application code. |
| Styling | CSS | Global app styling. |
| Frontend build | Vite | Development server and production frontend build. |
| Native code | Rust | Tauri backend and operating-system integration. |

## Mental Model

Svelte renders the user interface. TypeScript owns frontend application logic. Vite serves and builds the frontend. Tauri opens that frontend in a native desktop window. Rust handles native integration through Tauri.

```text
Svelte + TypeScript -> Vite -> Tauri WebView -> Rust/Tauri -> operating system
```

In development, Tauri starts Vite and opens a desktop window pointed at the Vite dev server.

In production, Vite writes static frontend files to `dist/`, then Tauri packages those files into the desktop app.

::: details Why Vite and Tauri both run during development
Tauri owns the native desktop window. Vite owns frontend transformation and hot reload. During development, Tauri starts Vite through `beforeDevCommand`, then opens a native window pointed at the Vite dev server.
:::

## Pages

- [Tauri](./tauri.md)
- [Svelte](./svelte.md)
- [Vite](./vite.md)
- [Rust](./rust.md)

## Project Rules

Workday logic belongs in TypeScript under `src/app/modules/workday/`. Rust should be used for native capabilities, not for duplicating frontend business rules.

Runtime behavior comes from `touchgrass.toml` where specified. Toolchain files such as `package.json`, `Cargo.toml`, `vite.config.ts`, and `tauri.conf.json` remain separate because their tools require them.
