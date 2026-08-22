# Getting Started

**Install dependencies**

```bash
npm install
```

**Start the real desktop app in development**

::: tip
For normal development, use `npm run tauri -- dev`.
:::

```bash
npm run tauri -- dev
```

This command starts the Vite frontend dev server and the Tauri desktop app. You do not need to manually open a webserver.

**Start only the frontend dev server**

::: warning
`npm run dev` does not start the native Tauri shell. Use it only when desktop behavior is not relevant.
:::

```bash
npm run dev
```

Use this only when you want to inspect the frontend in a browser-like environment. It does not start the desktop app shell.

**Build only the frontend**

```bash
npm run build
```

This creates `dist/`.

**Build the desktop app**

```bash
npm run tauri -- build
```

This runs the frontend build first, then builds and bundles the Tauri app.

You do not need to run `tsc -w`. Vite handles TypeScript transpilation while serving/building. For type checking, use:

```bash
node node_modules/svelte-check/bin/svelte-check --tsconfig ./tsconfig.json
```
