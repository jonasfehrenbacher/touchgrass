# Getting Started

::: warning
On Linux, `npm run tauri -- dev` can fail if the Tauri system packages are missing. Install the packages listed in [Development Environment](/development-environment).
:::

## Prerequisites

Before running touchgrass, install:

- Node.js and npm,
- Rust and Cargo,
- Tauri system packages for your operating system.

See [Development Environment](/development-environment) for exact package names and setup details.

## Install Dependencies

```bash
npm install
```

## Run The Desktop App

::: tip
For normal development, use `npm run tauri -- dev`.
:::

```bash
npm run tauri -- dev
```

This command starts the Vite frontend dev server and the Tauri desktop app. You do not need to manually open a webserver.

## Run Frontend Only

::: warning
`npm run dev` does not start the native Tauri shell. Use it only when desktop behavior is not relevant.
:::

```bash
npm run dev
```

Use this only when you want to inspect the frontend in a browser-like environment. It does not start the desktop app shell.

## Build Frontend Only

```bash
npm run build
```

This creates `dist/`.

## Build Desktop App

Before a release build, update the app version with the [Version Bump](/version-bump) checklist.

```bash
npm run tauri -- build
```

This runs the frontend build first, then builds and bundles the Tauri app.

**Building Windows on linux:**

```bash
$ npm run tauri -- build --runner cargo-xwin --target x86_64-pc-windows-msvc
```

**Output:**
- touchgrass/src-tauri/target/x86_64-pc-windows-msvc/release/bundle/nsis/touchgrass_1.1.0_x64-setup.exe
- touchgrass/src-tauri/target/release/bundle/appimage/touchgrass_1.1.0_amd64.AppImage
- touchgrass/src-tauri/target/release/bundle/rpm/touchgrass-1.1.0-1.x86_64.rpm
- touchgrass/src-tauri/target/release/bundle/deb/touchgrass_1.1.0_amd64.deb

## Documentation

Start the documentation site:

```bash
npm run docs:dev
```

Build the documentation site:

```bash
npm run docs:build
```

Both commands generate the TypeScript API docs before running VitePress.

## Type Checking

You do not need to run `tsc -w`. Vite handles TypeScript transpilation while serving and building.

For Svelte and TypeScript diagnostics, use:

```bash
node node_modules/svelte-check/bin/svelte-check --tsconfig ./tsconfig.json
```
