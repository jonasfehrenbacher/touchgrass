# Project Structure

This project is a desktop app with a web frontend.

The frontend is written with Svelte and TypeScript. Vite compiles and serves that frontend. Tauri wraps the compiled frontend in a native desktop window and uses Rust/Cargo for the native application shell.

## Annotated Tree

```text
touchgrass/
├── .gitignore                         # Files and build artifacts Git should ignore.
├── AGENTS.md                          # Agent working rules; do not edit unless explicitly requested.
├── PLAN.md                            # Project implementation plan; do not edit unless explicitly requested.
├── README.md                          # Short project introduction.
├── SPEC.md                            # Project behavior and architecture specification.
├── docs/
│   ├── tauri-setup-log.md             # Notes from creating a Tauri app.
│   └── vitepress/                     # VitePress documentation site.
│       ├── architecture.md            # Architecture rules and boundaries.
│       ├── getting-started.md         # Common development commands.
│       ├── project-structure.md       # This project map.
│       ├── tauri-ipc.md               # Frontend/native IPC boundary.
│       └── tech-stack/                # Technology overview and tool notes.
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

## Generated Folders

Generated folders should not be edited directly.

```text
dist/                                  # Frontend build output from npm run build.
node_modules/                          # Installed npm packages.
docs/vitepress/.vitepress/cache        # VitePress cache output.
docs/vitepress/.vitepress/dist         # VitePress static build output.
src-tauri/target/                      # Cargo build output if Cargo builds inside src-tauri.
src-tauri/gen/                         # Generated Tauri schema files.
```
