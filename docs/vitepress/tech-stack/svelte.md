# Svelte 5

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

## Used Features

### Components

Svelte 5 components are `.svelte` files that combine TypeScript, markup, and optional component-scoped styles. touchgrass uses components for app views and should keep workday logic outside those views.

Further reading: [Svelte basic markup](https://svelte.dev/docs/svelte/basic-markup)

### TypeScript

Svelte supports TypeScript in component scripts with `lang="ts"`. touchgrass uses TypeScript for frontend code and shared app modules.

Further reading: [Svelte TypeScript](https://svelte.dev/docs/typescript)

### Props

Svelte 5 uses `$props()` for component inputs. touchgrass should introduce props when views split into smaller components that need explicit data from a parent.

Further reading: [Svelte `$props`](https://svelte.dev/docs/svelte/$props)

### Reactivity

Svelte 5 uses runes such as `$state`, `$derived`, and `$effect` for local reactive state. Use them for view state, not for replacing workday module logic.

Further reading: [Svelte runes](https://svelte.dev/docs/svelte/what-are-runes)

### Template Control Flow

Svelte templates support conditionals and loops. These are useful for switching between setup, timer, and end-of-day UI once those views are implemented.

Further reading: [Svelte logic blocks](https://svelte.dev/docs/svelte/if)

## References

- [Svelte documentation](https://svelte.dev/docs)
- [Svelte with TypeScript](https://svelte.dev/docs/typescript)
