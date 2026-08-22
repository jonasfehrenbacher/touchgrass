# Vite

## Role In touchgrass

Vite is the frontend development server and production frontend build tool.

In development, Tauri loads the Vite dev server. In production, Vite builds static frontend files that Tauri packages into the desktop app.

## Where It Lives

- `vite.config.ts`
- `index.html`
- `src/main.ts`
- `package.json`

## How We Use It

Vite compiles Svelte, TypeScript, CSS, and npm imports into browser-compatible assets for the Tauri WebView.

The dev server uses port `1420`, and Tauri expects the same URL in `src-tauri/tauri.conf.json`.

## Common Commands

```bash
npm run dev
npm run build
npm run preview
```

For normal desktop development, prefer:

```bash
npm run tauri -- dev
```

## Used Features

### Dev Server

Vite serves the frontend during development. In touchgrass, Tauri loads that dev server instead of opening a separate browser workflow.

Further reading: [Vite getting started](https://vite.dev/guide/)

### Svelte Plugin

The Svelte Vite plugin lets Vite compile `.svelte` files. touchgrass configures it in `vite.config.ts`.

Further reading: [Vite plugins](https://vite.dev/guide/using-plugins)

### TypeScript Transpilation

Vite transpiles TypeScript for the browser/WebView. Type checking is handled separately by Svelte tooling.

Further reading: [Vite TypeScript support](https://vite.dev/guide/features.html#typescript)

### Hot Module Replacement

Vite can update frontend modules while the app is running. This is useful for normal Svelte, TypeScript, and CSS changes under `src/`.

Further reading: [Vite features](https://vite.dev/guide/features.html)

### Production Build

Vite writes the frontend build output to `dist/`. Tauri packages that output into the desktop app.

Further reading: [Building for production](https://vite.dev/guide/build)

## References

- [Vite documentation](https://vite.dev/)
- [Vite config reference](https://vite.dev/config/)
