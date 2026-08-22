# Vite In touchgrass

Vite is the frontend development server and frontend build tool for touchgrass.

It is responsible for the web part of the app: TypeScript, Svelte components, CSS, imports, browser-compatible modules, development reloads, and production frontend bundles. It does not build the native desktop application. Tauri and Cargo handle the native desktop shell and packaging.

## What Vite Solves

Without a tool like Vite, the browser cannot directly run this project as written. The frontend uses files and features that need transformation first:

- `.svelte` component files
- TypeScript files such as `src/main.ts`
- npm package imports such as `svelte`
- CSS imports from TypeScript
- module bundling for production

Vite has two main jobs here:

- In development, it starts a local dev server and transforms files as they are requested.
- In production, it builds optimized static frontend files into `dist/`.

Vite is fast in development because it does not bundle the whole app before starting. It starts the server quickly, then transforms modules on demand. When a frontend file changes, Vite uses HMR, hot module replacement, to update the running page without restarting the whole app when possible.

## How Vite Fits Into This Project

The stack has separate responsibilities:

| Part | Role |
| --- | --- |
| TypeScript | Language used for typed frontend code. |
| Svelte | UI component framework. |
| Vite | Serves and builds the frontend. |
| Tauri 2 | Creates the native desktop window and packages the app. |
| Rust/Cargo | Builds the native Tauri code in `src-tauri/`. |

The frontend entrypoint is `src/main.ts`. It mounts `src/app/App.svelte` into `index.html`. Vite reads that dependency graph and turns it into JavaScript/CSS the webview can run.

Tauri then loads the frontend in a native desktop window. In development, it loads Vite's dev server. In production, it loads the built frontend files.

## Development Flow

The main desktop development command is:

```bash
npm run tauri -- dev
```

The flow is:

```text
TypeScript/Svelte -> Vite dev server -> Tauri WebView
```

More explicitly:

```text
npm run tauri -- dev
-> Tauri CLI reads src-tauri/tauri.conf.json
-> Tauri runs npm run dev from beforeDevCommand
-> npm run dev starts Vite
-> Vite reads vite.config.ts
-> Vite starts http://localhost:1420
-> Tauri starts Cargo for the Rust code in src-tauri/
-> Cargo compiles the native Tauri shell
-> Tauri opens a desktop window pointed at http://localhost:1420
-> the Tauri window requests frontend files from Vite
-> Vite transforms TypeScript and Svelte files on demand
```

The Vite-only development command is:

```bash
npm run dev
```

This starts only the frontend server. It is useful for quick browser-based UI debugging, but it does not start the native Tauri window or test desktop behavior.

### Port And Tauri Connection

Vite uses port `1420`, configured in `vite.config.ts`:

```ts
server: {
  port: 1420,
  strictPort: true,
}
```

Tauri connects to that same server through `src-tauri/tauri.conf.json`:

```json
"devUrl": "http://localhost:1420"
```

These values must agree. If Vite runs on a different port, Tauri will open a blank or failed window because it cannot load the frontend.

### What Happens When Files Change

For normal frontend changes in `.ts`, `.svelte`, or `.css` files under `src/`, Vite should update the running frontend through HMR.

Usually no restart is needed when changing:

- `src/main.ts`
- `src/app/App.svelte`
- `src/app/styles.css`
- frontend helper modules under `src/`

Restart `npm run tauri -- dev` when changing:

- `vite.config.ts`
- `svelte.config.js`
- `tsconfig.json` or `tsconfig.node.json`
- `package.json` dependencies or scripts
- `src-tauri/tauri.conf.json`
- Rust files under `src-tauri/` if the Tauri dev process does not rebuild them cleanly

## Production Build Flow

The frontend build command is:

```bash
npm run build
```

That runs:

```bash
node node_modules/vite/bin/vite.js build
```

Vite builds the frontend and writes static output to:

```text
dist/
```

The desktop build command is:

```bash
npm run tauri -- build
```

The production flow is:

```text
TypeScript/Svelte -> Vite build -> dist/ -> Tauri build
```

More explicitly:

```text
npm run tauri -- build
-> Tauri CLI reads src-tauri/tauri.conf.json
-> Tauri runs npm run build from beforeBuildCommand
-> Vite compiles and bundles the frontend into dist/
-> Cargo builds the native Tauri application
-> Tauri packages the native app with the frontend files
```

The connection is configured in `src-tauri/tauri.conf.json`:

```json
"beforeBuildCommand": "npm run build",
"frontendDist": "../dist"
```

Vite builds only the frontend. Tauri builds and packages the desktop application.

## Commands

| Command | What it does | When to use it |
| --- | --- | --- |
| `npm install` | Installs JavaScript dependencies. | After cloning or when `package.json` changes. |
| `npm run dev` | Starts only the Vite frontend dev server. | Browser-based frontend debugging. |
| `npm run build` | Builds only the frontend into `dist/`. | Check the frontend production build. |
| `npm run preview` | Serves the built frontend output for preview. | Inspect `dist/` without Tauri. |
| `npm run tauri -- dev` | Starts Vite and the Tauri desktop app. | Normal desktop development. |
| `npm run tauri -- build` | Builds frontend and native desktop packages. | Production desktop packaging. |
| `node node_modules/svelte-check/bin/svelte-check --tsconfig ./tsconfig.json` | Checks Svelte and TypeScript diagnostics. | Type-checking and frontend validation. |

## Important Configuration

### `vite.config.ts`

```ts
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vite';

export default defineConfig({
  clearScreen: false,
  plugins: [svelte()],
  server: {
    port: 1420,
    strictPort: true,
  },
});
```

Important settings:

- `plugins: [svelte()]` enables Vite to understand and transform `.svelte` files.
- `clearScreen: false` keeps previous terminal output visible. This is useful with Tauri because Rust/Cargo errors should not be hidden by Vite clearing the terminal.
- `server.port: 1420` fixes the dev server port.
- `server.strictPort: true` makes Vite fail if port `1420` is busy instead of silently choosing another port. This matters because Tauri expects `http://localhost:1420`.

There are currently no aliases configured in Vite. Imports use normal relative paths, such as `./app/App.svelte` and `../core/time`.

There is no custom Vite build output directory configured. Vite's default output is `dist/`, and Tauri is configured to use `../dist` from inside `src-tauri/`.

There is no custom HMR or host configuration. The npm script passes `--host 127.0.0.1`, so the dev server is intended for local development on this machine.

### `svelte.config.js`

```js
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

export default {
  preprocess: vitePreprocess(),
};
```

This lets Svelte tooling handle TypeScript and other Vite-compatible preprocessing inside `.svelte` files.

### `src-tauri/tauri.conf.json`

Vite-related Tauri settings:

```json
"beforeDevCommand": "npm run dev",
"beforeBuildCommand": "npm run build",
"devUrl": "http://localhost:1420",
"frontendDist": "../dist"
```

These settings mean:

- Tauri starts Vite for development.
- Tauri runs the Vite production build before packaging.
- Tauri's dev window loads `http://localhost:1420`.
- Tauri's production build uses the files in `dist/`.

## Vite And TypeScript

Vite can transform `.ts` files into JavaScript, but it does not perform full TypeScript type checking during normal dev/build transforms.

That means this can happen:

```text
Vite build succeeds, but type checking still finds errors.
```

Use Svelte's checker for project diagnostics:

```bash
node node_modules/svelte-check/bin/svelte-check --tsconfig ./tsconfig.json
```

The relevant TypeScript files are:

- `tsconfig.json` for frontend TypeScript and Svelte files under `src/`
- `tsconfig.node.json` for Node-side config files such as `vite.config.ts`

## Environment Variables

Vite exposes frontend environment variables through:

```ts
import.meta.env
```

This project does not currently define `.env` files or a custom environment prefix.

By Vite convention, frontend environment variables must be prefixed with `VITE_` to be exposed to frontend code. For example:

```text
VITE_EXAMPLE=value
```

Then frontend code could read:

```ts
import.meta.env.VITE_EXAMPLE
```

Frontend environment variables are bundled into code that users can inspect. Do not put secrets, tokens, passwords, private keys, or credentials in `VITE_` variables.

If an environment value must remain secret, it does not belong in the Vite frontend bundle.

## Dependencies, Assets, And Imports

Vite understands normal frontend imports:

```ts
import App from './app/App.svelte';
import './app/styles.css';
import { mount } from 'svelte';
```

It can import:

- npm packages installed in `node_modules/`
- local `.ts` modules
- local `.svelte` components
- CSS files
- frontend assets such as images, when imported or referenced from frontend code

Restart Vite after changing:

- installed dependencies
- `package.json`
- `vite.config.ts`
- `svelte.config.js`
- TypeScript config
- environment files

## Advantages And Limitations

Vite is useful here because it provides:

- a fast local development server
- fast updates for frontend changes through HMR
- Svelte and TypeScript integration through `@sveltejs/vite-plugin-svelte`
- optimized production frontend builds
- simple integration with Tauri through `devUrl` and `frontendDist`

Important limitations:

- Vite does not fully type-check TypeScript by itself.
- Vite configuration adds another layer to understand.
- Vite and Tauri must agree on the dev port and production output directory.
- Vite only builds the frontend; Rust/Tauri build the native app.

## Troubleshooting

### Port 1420 Is Already In Use

Because `strictPort` is enabled, Vite will fail instead of using another port.

Fix: stop the process using port `1420`, or intentionally change both:

- `server.port` in `vite.config.ts`
- `devUrl` in `src-tauri/tauri.conf.json`

### Tauri Window Is Blank

Common causes:

- Vite is not running anymore.
- `devUrl` does not match the actual Vite URL.
- the frontend has a runtime error.
- `npm run tauri -- dev` exited after printing the Vite URL.

Check the terminal output after the Vite URL. The URL appearing only proves Vite started; it does not prove the Tauri app kept running.

### `frontendDist` Is Wrong

Production Tauri builds expect frontend output at:

```json
"frontendDist": "../dist"
```

That matches Vite's default `dist/` output. If the Vite output directory changes, `frontendDist` must change too.

### HMR Stops Working

Try restarting:

```bash
npm run tauri -- dev
```

HMR is for frontend module changes. Config changes, dependency changes, and some native/Tauri changes usually need a restart.

### Import Cannot Be Resolved

Check that:

- the path is correct
- the file extension is supported
- the dependency is installed
- no alias is being assumed, because this project currently has no Vite aliases

### Environment Variable Is Missing

Check that:

- the variable name starts with `VITE_`
- the dev server was restarted after changing env files
- the value is read through `import.meta.env`

### Dependency Or Cache Problems

Try reinstalling dependencies if npm packages look inconsistent:

```bash
npm install
```

If Vite dependency optimization behaves strangely, stop the dev server and start it again.

### Vite Build Succeeds But Checking Fails

This is expected if the issue is a type/Svelte diagnostic that Vite did not block on. Run:

```bash
node node_modules/svelte-check/bin/svelte-check --tsconfig ./tsconfig.json
```

Fix those diagnostics separately from the Vite build.

## When Do I Need To Care About Vite?

Most normal work in this project does not require touching Vite. If you are editing `.ts`, `.svelte`, or `.css` files under `src/`, Vite should just serve and update the frontend.

You usually need to care about Vite when:

- changing development server settings
- changing the port or host
- adding path aliases
- adding Vite plugins
- changing environment variable handling
- changing frontend build behavior
- debugging why Tauri cannot load the frontend
- debugging imports, assets, or HMR

## Quick Reference

| Item | Value |
| --- | --- |
| Vite config | `vite.config.ts` |
| Svelte config | `svelte.config.js` |
| Frontend entry HTML | `index.html` |
| Frontend entry TypeScript | `src/main.ts` |
| Main Svelte component | `src/app/App.svelte` |
| Dev server URL | `http://localhost:1420` |
| Vite dev command | `npm run dev` |
| Tauri dev command | `npm run tauri -- dev` |
| Frontend build command | `npm run build` |
| Tauri build command | `npm run tauri -- build` |
| Frontend build output | `dist/` |
| Tauri dev URL setting | `src-tauri/tauri.conf.json` -> `devUrl` |
| Tauri production frontend setting | `src-tauri/tauri.conf.json` -> `frontendDist` |
| Type/Svelte check | `node node_modules/svelte-check/bin/svelte-check --tsconfig ./tsconfig.json` |

The key rule: `vite.config.ts` controls how the frontend is served and built; `src-tauri/tauri.conf.json` tells Tauri where to find that frontend in development and production.
