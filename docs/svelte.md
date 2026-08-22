# Svelte In touchgrass

Svelte is the UI component framework used by the touchgrass frontend.

It is responsible for the visible interface inside the Tauri desktop window. Svelte is not the desktop runtime, not the build tool, and not the Rust backend. In this project, Svelte components are compiled by Vite and then shown inside a Tauri WebView.

## What Svelte Is

Svelte lets you write UI as components. A component is usually a `.svelte` file containing:

- TypeScript or JavaScript logic
- HTML-like markup
- optional component-scoped CSS

Unlike runtime-heavy frontend frameworks, Svelte does much of its work at build time. Vite and the Svelte plugin compile `.svelte` files into JavaScript that the browser or Tauri WebView can run.

The installed Svelte dependency is Svelte 5. This repo currently uses simple Svelte component syntax and does not yet use Svelte 5 runes such as `$state`, `$derived`, `$effect`, or `$props`.

## How Svelte Fits Into This Project

| Part | Role |
| --- | --- |
| Svelte | UI components and reactive frontend rendering. |
| TypeScript | Typed frontend logic and helper modules. |
| Vite | Development server and frontend build tool. |
| Tauri 2 | Native desktop window, native APIs, Rust integration, packaging. |
| Rust/Cargo | Native code under `src-tauri/`. |

Current frontend path:

```text
index.html
-> src/main.ts
-> src/app/App.svelte
-> src/app/styles.css
```

`src/main.ts` mounts the Svelte app into the `#app` element in `index.html`:

```ts
import App from './app/App.svelte';
import './app/styles.css';
import { mount } from 'svelte';

const app = mount(App, {
  target: document.getElementById('app') as HTMLElement,
});

export default app;
```

## Anatomy Of A `.svelte` File

The current app component is `src/app/App.svelte`:

```svelte
<script lang="ts">
  import { formatLocalTime } from '../core/time';

  const defaultStartTime = formatLocalTime(new Date());
</script>

<main class="setup">
  <section class="setup__panel" aria-labelledby="setup-title">
    <p class="setup__eyebrow">touchgrass</p>
    <h1 id="setup-title" class="setup__title">Start your workday</h1>
    <dl class="setup__defaults">
      <div class="setup__default-row">
        <dt class="setup__default-label">Start time</dt>
        <dd class="setup__default-value">{defaultStartTime}</dd>
      </div>
      <div class="setup__default-row">
        <dt class="setup__default-label">Work duration</dt>
        <dd class="setup__default-value">08:00</dd>
      </div>
    </dl>
  </section>
</main>
```

Parts:

- `<script lang="ts">` contains TypeScript logic for the component.
- Markup describes the UI.
- `{defaultStartTime}` inserts a TypeScript value into the markup.
- This component does not include a `<style>` block. Styling currently lives in `src/app/styles.css`.

## Components

A Svelte component is a `.svelte` file. The current repo has one component:

```text
src/app/App.svelte
```

A component is imported like a normal module:

```ts
import App from './app/App.svelte';
```

As the app grows, new view components should live under `src/app/` following the architecture in `SPEC.md`, eventually under paths such as `src/app/views/default/` when those views are implemented.

A typical future child component would look like this:

```svelte
<script lang="ts">
  interface Props {
    label: string;
    value: string;
  }

  let { label, value }: Props = $props();
</script>

<div class="setup__default-row">
  <dt class="setup__default-label">{label}</dt>
  <dd class="setup__default-value">{value}</dd>
</div>
```

That example uses Svelte 5 `$props()`. The current repository does not use props yet, so introduce this only when a component actually needs input from a parent.

## Reactivity

Svelte updates the UI when reactive component state changes.

This project currently has no mutable component state. `defaultStartTime` is a constant computed once when the component is created:

```ts
const defaultStartTime = formatLocalTime(new Date());
```

For future mutable local state in Svelte 5, use runes:

```svelte
<script lang="ts">
  let duration = $state(8);
  let durationLabel = $derived(`${duration}:00`);

  function increaseDuration() {
    duration += 1;
  }
</script>

<button onclick={increaseDuration}>Increase</button>
<p>{durationLabel}</p>
```

Use `$state` for local mutable values, `$derived` for values calculated from other state, and `$effect` for side effects that should run when dependencies change.

Do not add shared state just because a value exists. Keep state local until multiple components genuinely need it.

## Props And Component Communication

Current repo status:

- no props yet
- no child components yet
- no custom component events yet
- no shared Svelte stores yet

Recommended project direction:

- Parent to child: pass props.
- Child to parent: pass callback props when a child needs to report an action.
- Unrelated components: use a shared TypeScript module or Svelte state/store only when local state is no longer enough.
- Workday logic belongs in TypeScript modules under `src/app/modules/workday/`, not inside view components.

A future callback-prop pattern can look like this:

```svelte
<script lang="ts">
  interface Props {
    onStart: () => void;
  }

  let { onStart }: Props = $props();
</script>

<button onclick={onStart}>Start</button>
```

## Conditional Rendering And Loops

The current component does not use conditionals or loops yet. These are common Svelte template features you will likely need soon.

Conditional rendering:

```svelte
{#if isOvertime}
  <p class="timer__status">Overtime</p>
{:else}
  <p class="timer__status">Working</p>
{/if}
```

List rendering:

```svelte
{#each rows as row (row.label)}
  <div class="setup__default-row">
    <dt>{row.label}</dt>
    <dd>{row.value}</dd>
  </div>
{/each}
```

Use a stable key, such as `(row.label)` or `(item.id)`, when rendering lists that may change order or update.

`{#await}` is useful for promises, but the current repository does not use it. For Tauri calls, explicit loading/error state is often clearer.

## Events And User Input

The current component has no event handlers or form bindings yet.

In Svelte 5, DOM events use normal event property names:

```svelte
<button onclick={handleClick}>Start</button>
```

Input binding:

```svelte
<script lang="ts">
  let startTime = $state('08:42');
</script>

<input bind:value={startTime} />
```

Form handling:

```svelte
<script lang="ts">
  function submit(event: SubmitEvent) {
    event.preventDefault();
  }
</script>

<form onsubmit={submit}>
  <button type="submit">Start</button>
</form>
```

Use form events for setup screens, button events for direct commands, and bindings for editable inputs.

## State Management

Current state management is minimal:

- `App.svelte` has one computed constant.
- `src/core/time.ts` contains a generic helper.
- There are no Svelte stores.
- There is no rune-based shared state module yet.

Where new state should normally live:

- UI-only state stays in the component.
- Workday state and timer calculations belong in `src/app/modules/workday/` when that module is implemented.
- Generic helpers that do not know about touchgrass can live in `src/core/`.
- Platform/native state should not leak into shared workday logic.

This matters because views should consume workday state; they should not own the workday rules.

## Lifecycle

A Svelte component is created when it is mounted and destroyed when removed.

Current repo:

- `src/main.ts` mounts `App.svelte` once.
- No component uses `onMount` yet.
- No component uses `$effect` cleanup yet.

Use `onMount` for browser-only setup that should run after the component appears:

```svelte
<script lang="ts">
  import { onMount } from 'svelte';

  onMount(() => {
    const id = window.setInterval(() => {
      // update UI state
    }, 1000);

    return () => window.clearInterval(id);
  });
</script>
```

For reactive side effects in Svelte 5, prefer `$effect` when the effect depends on reactive values. Return a cleanup function when the effect registers timers, listeners, or subscriptions.

## Svelte And Tauri

This project currently depends on `@tauri-apps/api`, but the Svelte frontend does not call Tauri APIs yet.

The boundary will look like this when needed:

```text
Svelte UI -> Tauri JavaScript API / invoke -> Rust backend
```

A future command call from a Svelte component might look like this:

```svelte
<script lang="ts">
  import { invoke } from '@tauri-apps/api/core';

  let message = $state('');
  let error = $state('');

  async function loadMessage() {
    error = '';

    try {
      message = await invoke<string>('command_name');
    } catch (unknownError) {
      error = unknownError instanceof Error ? unknownError.message : String(unknownError);
    }
  }
</script>

<button onclick={loadMessage}>Load</button>
{#if message}<p>{message}</p>{/if}
{#if error}<p>{error}</p>{/if}
```

Only call Tauri APIs from frontend code that actually needs native functionality. Pure workday calculations should stay in TypeScript modules and should not depend on Tauri.

## Async Code

Async work in components should represent its UI state explicitly:

```svelte
<script lang="ts">
  let isLoading = $state(false);
  let error = $state('');

  async function startWorkday() {
    isLoading = true;
    error = '';

    try {
      // await async work here
    } catch (unknownError) {
      error = unknownError instanceof Error ? unknownError.message : String(unknownError);
    } finally {
      isLoading = false;
    }
  }
</script>
```

Practical rules:

- `await` Tauri commands and other async calls.
- Show loading state when the user is waiting.
- Show clear errors when an action fails.
- Avoid updating stale UI after a component unmounts or after a newer request has replaced an older one.

## Styling

Current styling is global CSS imported by `src/main.ts`:

```ts
import './app/styles.css';
```

The stylesheet is:

```text
src/app/styles.css
```

It uses BEM-style classes such as:

```css
.setup {}
.setup__panel {}
.setup__default-row {}
```

This matches the project rule to use BEM naming.

Svelte also supports component-scoped `<style>` blocks inside `.svelte` files. This project does not currently use them. If component-specific styles become useful, keep class names consistent with BEM and avoid moving broad global styles into individual components without a reason.

There is no CSS framework and no CSS preprocessor currently configured.

## TypeScript In Svelte

Use TypeScript in Svelte components with:

```svelte
<script lang="ts">
  const value: string = 'touchgrass';
</script>
```

Svelte tooling is configured in `svelte.config.js`:

```js
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

export default {
  preprocess: vitePreprocess(),
};
```

TypeScript config for frontend and Svelte files is in `tsconfig.json`.

Use this check command for Svelte and TypeScript diagnostics:

```bash
node node_modules/svelte-check/bin/svelte-check --tsconfig ./tsconfig.json
```

Vite can transform TypeScript, but it does not replace `svelte-check` for diagnostics.

## Project Structure

Current frontend structure:

```text
src/
├── main.ts              # mounts the Svelte app
├── app/
│   ├── App.svelte       # current top-level component
│   └── styles.css       # global frontend styles
└── core/
    └── time.ts          # generic helper independent of touchgrass behavior
```

Expected direction from `SPEC.md` and `PLAN.md`:

```text
src/app/modules/workday/ # workday logic, timer logic, persistence, types
src/app/views/default/   # setup, timer, and end-of-day Svelte views
```

Use this split when adding new code:

- Components and view-specific UI go under `src/app/`.
- Workday rules go under `src/app/modules/workday/`.
- Generic helpers go under `src/core/` only when truly application-independent.
- Tauri/native integration should stay at the app/platform boundary, not in generic workday logic.

## Common Developer Tasks

Create a component:

```text
src/app/views/default/SetupView.svelte
```

Add local state:

```svelte
<script lang="ts">
  let duration = $state(8);
</script>
```

Add a prop:

```svelte
<script lang="ts">
  interface Props {
    title: string;
  }

  let { title }: Props = $props();
</script>

<h1>{title}</h1>
```

Render conditionally:

```svelte
{#if error}
  <p class="setup__error">{error}</p>
{/if}
```

Render a list:

```svelte
{#each items as item (item.id)}
  <p>{item.label}</p>
{/each}
```

Handle a button click:

```svelte
<button onclick={startWorkday}>Start</button>
```

Bind an input:

```svelte
<input bind:value={startTime} />
```

Call a Tauri command:

```ts
import { invoke } from '@tauri-apps/api/core';

const result = await invoke<string>('command_name');
```

Add styling:

```css
.setup__error {
  color: #fca5a5;
}
```

Update shared state:

- First prefer local component state.
- If multiple views need the same state, put the state contract in a TypeScript module under `src/app/modules/`.
- Keep workday calculations out of Svelte components.

## Common Mistakes And Troubleshooting

- Putting workday business rules directly into a Svelte view. Move them to a TypeScript module under `src/app/modules/workday/`.
- Forgetting that current `defaultStartTime` is computed once. If it should update, make it state and update it intentionally.
- Assuming Vite type-checks everything. Run `svelte-check` for diagnostics.
- Importing with aliases that do not exist. This project currently uses relative imports.
- Calling async Tauri commands without `await` or error handling.
- Confusing frontend errors with Rust/Tauri backend errors. Browser/WebView console errors usually come from Svelte/frontend code; Cargo/Rust errors appear in the terminal.
- Placing state at module scope when it should be per component instance.
- Rendering lists without stable keys when items can be reordered or updated.
- Expecting component local state to survive unmount/remount. Move persistent state to a module or persistence layer when needed.

## When Should Code Be A Svelte Component?

Create a `.svelte` component when the code owns UI markup or user interaction.

Keep code in a `.ts` module when it is:

- calculation logic
- validation logic
- formatting logic
- persistence or service logic
- workday/timer state transitions
- reusable types

Move state into shared modules only when more than one component needs it or when it represents application state rather than local UI state.

Move functionality into Tauri/Rust when it needs native desktop APIs, filesystem access outside normal browser limits, autostart, notifications, window control, or other platform integration.

## What Svelte Does Not Do

Svelte does not replace:

- TypeScript
- Vite
- Tauri
- Rust

Svelte is responsible for frontend UI and reactive behavior. Vite serves and builds it. Tauri runs it inside a native desktop app. Rust handles native backend code.

## Quick Reference

| Need | Syntax or file |
| --- | --- |
| Top-level app component | `src/app/App.svelte` |
| Mount Svelte app | `src/main.ts` with `mount(App, { target })` |
| Svelte TypeScript block | `<script lang="ts">...</script>` |
| Insert value in markup | `{value}` |
| Local mutable state | `let value = $state(initialValue)` |
| Derived state | `let doubled = $derived(value * 2)` |
| Effect | `$effect(() => { ... })` |
| Props | `let { name }: Props = $props()` |
| Conditional | `{#if condition}...{:else}...{/if}` |
| Loop | `{#each items as item (item.id)}...{/each}` |
| Button event | `<button onclick={handler}>` |
| Input binding | `<input bind:value={value} />` |
| Mount lifecycle | `onMount(() => { ... })` |
| Current global CSS | `src/app/styles.css` |
| Tauri command call | `invoke` from `@tauri-apps/api/core` |
| Frontend dev | `npm run dev` |
| Desktop dev | `npm run tauri -- dev` |
| Frontend build | `npm run build` |
| Svelte/TS check | `node node_modules/svelte-check/bin/svelte-check --tsconfig ./tsconfig.json` |

The main rule for this project: Svelte components should present and collect UI state; TypeScript modules should own workday rules; Tauri/Rust should handle native desktop integration.
