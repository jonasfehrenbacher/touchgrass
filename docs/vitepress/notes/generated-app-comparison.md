# Why The Generated App Looks Different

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