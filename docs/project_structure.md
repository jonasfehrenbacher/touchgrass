# Project Structure

This project is a desktop app with a web frontend.

The frontend is written with Svelte and TypeScript. Vite compiles and serves that frontend. Tauri wraps the compiled frontend in a native desktop window and uses Rust/Cargo for the native application shell.

## Mental Model

- **Svelte** is the UI component framework. Files like `App.svelte` describe what appears in the window.
- **TypeScript** is JavaScript with types. It is used for frontend code and checked by Svelte tooling.
- **Vite** is the frontend development server and build tool. It compiles Svelte and TypeScript into browser JavaScript/CSS.
- **Tauri** is the native desktop app shell. It is not a JavaScript framework. It creates the desktop window and loads the frontend into the OS webview.
- **Rust/Cargo** build the native Tauri part under `src-tauri/`.

In development, Tauri starts Vite, then opens a native desktop window pointed at Vite's dev server.

In production, Vite writes static frontend files to `dist/`, then Tauri packages those files into the desktop app.

## How To Start

Install dependencies:

```bash
npm install
```

Start the real desktop app in development:

```bash
npm run tauri -- dev
```

This command starts the Vite frontend dev server and the Tauri desktop app. You do not need to manually open a webserver.

Start only the frontend dev server:

```bash
npm run dev
```

Use this only when you want to inspect the frontend in a browser-like environment. It does not start the desktop app shell.

Build only the frontend:

```bash
npm run build
```

This creates `dist/`.

Build the desktop app:

```bash
npm run tauri -- build
```

This runs the frontend build first, then builds and bundles the Tauri app.

You do not need to run `tsc -w`. Vite handles TypeScript transpilation while serving/building. For type checking, use:

```bash
node node_modules/svelte-check/bin/svelte-check --tsconfig ./tsconfig.json
```

## Dependency Flow

Development:

```text
npm run tauri -- dev
-> Tauri CLI reads src-tauri/tauri.conf.json
-> Tauri runs npm run dev from beforeDevCommand
-> Vite reads vite.config.ts
-> Vite compiles src/main.ts and Svelte files
-> Cargo compiles src-tauri Rust code
-> Tauri opens a desktop window pointed at http://localhost:1420
```

Production:

```text
npm run tauri -- build
-> Tauri CLI reads src-tauri/tauri.conf.json
-> Tauri runs npm run build from beforeBuildCommand
-> Vite writes static frontend files to dist/
-> Cargo builds the native app
-> Tauri bundles the native app plus frontend files
```

## Annotated Tree

```text
touchgrass/
├── .gitignore                         # Files and build artifacts Git should ignore.
├── AGENTS.md                          # Agent working rules; do not edit unless explicitly requested.
├── PLAN.md                            # Project implementation plan; do not edit unless explicitly requested.
├── README.md                          # Short project introduction.
├── SPEC.md                            # Project behavior and architecture specification.
├── docs/
│   ├── project_structure.md           # This beginner-facing project map.
│   ├── tauri-setup-log.md             # Notes from creating a Tauri app.
│   └── tech-stack.md                  # Chosen technologies and install notes.
├── index.html                         # Browser entry HTML used by Vite for the plain Svelte app.
├── package-lock.json                  # Exact npm dependency versions.
├── package.json                       # npm scripts and JavaScript/Svelte/Tauri CLI dependencies.
├── svelte.config.js                   # Svelte tooling config used by svelte-check and Vite preprocessing.
├── touchgrass.toml                    # Runtime app configuration planned by SPEC.md.
├── tsconfig.json                      # TypeScript config for frontend and Svelte files.
├── tsconfig.node.json                 # TypeScript config for Node-side config files like vite.config.ts.
├── vite.config.ts                     # Vite config; wires in Svelte and port 1420 for Tauri dev.
├── src/                               # Frontend source code compiled by Vite.
│   ├── main.ts                        # Frontend entrypoint; mounts the Svelte app into index.html.
│   ├── app/                           # touchgrass-specific frontend app code.
│   │   ├── App.svelte                 # Current starter Svelte UI.
│   │   └── styles.css                 # Global frontend CSS using BEM-style classes.
│   └── core/                          # Application-independent frontend helpers.
│       └── time.ts                    # Generic local time formatting helper.
└── src-tauri/                         # Native Tauri desktop wrapper and Rust build files.
    ├── Cargo.lock                     # Exact Rust dependency versions.
    ├── Cargo.toml                     # Rust package/dependency config for the Tauri app.
    ├── build.rs                       # Tauri build script hook used by Cargo.
    ├── tauri.conf.json                # Tauri app config: dev server, bundle, window, app id.
    ├── capabilities/
    │   └── default.json               # Tauri permission capability for the main window.
    ├── icons/                         # App icons used by Tauri packaging.
    └── src/
        ├── lib.rs                     # Tauri builder setup.
        └── main.rs                    # Native executable entrypoint.
```

Generated folders that should not be edited directly:

```text
dist/                                  # Frontend build output from npm run build.
node_modules/                          # Installed npm packages.
src-tauri/target/                      # Cargo build output if Cargo builds inside src-tauri.
src-tauri/gen/                         # Generated Tauri schema files.
```

## Why The Generated App Looks Different

The generated app at `/home/jonas/Desktop/tmp/touchgrass` uses the SvelteKit template. That is why it contains files like:

```text
src/app.html
src/routes/+page.svelte
src/routes/+layout.ts
```

It also uses SvelteKit packages such as `@sveltejs/kit` and `@sveltejs/adapter-static`.

This repo currently uses plain Svelte with Vite directly. That is why it has:

```text
index.html
src/main.ts
src/app/App.svelte
```

Plain Svelte is smaller and enough for the current touchgrass MVP because the app starts as one small desktop interface. SvelteKit is still valid, but it adds routing and app-framework structure that this repo does not currently need.

## Normal Development Command

```bash
npm run tauri -- dev
```
