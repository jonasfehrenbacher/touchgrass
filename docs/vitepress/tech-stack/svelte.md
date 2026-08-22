# Svelte

## Role In touchgrass

Svelte is the UI component framework for the frontend. It renders the setup view, timer view, and end-of-day UI inside the Tauri window.

## Where It Lives

- `src/main.ts`
- `src/app/App.svelte`
- future views under `src/app/views/`

## How We Use It

Use Svelte for presentation and local view behavior.

Views should consume application state from TypeScript modules. They should not own workday calculations, persistence rules, timer state transitions, or platform-specific behavior.

Global styling currently lives in `src/app/styles.css`. CSS class names should use BEM naming.

## Common Commands

```bash
npm run dev
node node_modules/svelte-check/bin/svelte-check --tsconfig ./tsconfig.json
```

## References

- [Svelte documentation](https://svelte.dev/docs)
- [Svelte with TypeScript](https://svelte.dev/docs/typescript)
