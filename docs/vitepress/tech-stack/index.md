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

Tauri v2 vs Electron: https://www.buildmvpfast.com/blog/tauri-v2-vs-electron-desktop-apps-2026

## Mental Model

Svelte renders the user interface. TypeScript owns frontend application logic. Vite serves and builds the frontend. Tauri opens that frontend in a native desktop window. Rust handles native integration through Tauri.

```text
Svelte + TypeScript -> Vite -> Tauri WebView -> Rust/Tauri -> operating system
```

- **Svelte** is the UI component framework. Files like `App.svelte` describe what appears in the window.
- **TypeScript** is JavaScript with types. It is used for frontend code and checked by Svelte tooling.
- **Vite** is the frontend development server and build tool. It compiles Svelte and TypeScript into browser JavaScript/CSS.
- **Tauri** is the native desktop app shell. It is not a JavaScript framework. It creates the desktop window and loads the frontend into the OS webview.
- **Rust/Cargo** build the native Tauri part under `src-tauri/`.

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

## Versions

```bash
rustc --version
rustc 1.98.0 (88d9e12ae 2026-08-18)

cargo --version
cargo 1.98.0 (797e8a9bc 2026-08-05)

node --version
v20.19.2

npm --version
11.16.0
```

## Installs

- `sudo apt install libwebkit2gtk-4.1-dev`
- `sudo apt install librsvg2-dev`
- `curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh`
- `curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.7/install.sh | bash` (nvm)
- `npm install --save-dev vitepress@next`
- `npm install --save-dev typedoc typedoc-plugin-markdown typedoc-vitepress-theme`

## Used Tools

- `meld`