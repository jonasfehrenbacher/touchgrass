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

## References

- [Vite documentation](https://vite.dev/)
- [Vite config reference](https://vite.dev/config/)
