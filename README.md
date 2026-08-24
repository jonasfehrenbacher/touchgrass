# touchgrass

>> Your workday has an end. touchgrass makes sure you notice it.

touchgrass is a lightweight desktop app that helps you stop working when your workday is over.  The app starts automatically when the computer boots and prompts you to begin your workday. It tracks your remaining work time in a small, always-visible countdown timer and makes it increasingly obvious when it is time to stop.

## Dev workflow

**Run:**
```bash
npm run tauri -- dev
```

**What happens:**
```text
🡆 Start Tauri CLI.
🡆 Tauri reads src-tauri/tauri.conf.json.
🡆 Tauri runs `npm run dev` (from beforeDevCommand).
🡆 `npm run dev` starts Vite.
🡆 Vite reads vite.config.ts.
🡆 Vite starts the dev server at http://localhost:1420.
🡆 Tauri starts Cargo with `cargo run` (for the Rust app in src-tauri/).
🡆 Cargo compiles the native Tauri shell.
🡆 The Tauri shell opens a desktop window.
🡆 The desktop window requests http://localhost:1420 from Vite.
🡆 Vite reads index.html, src/main.ts, and imported Svelte files.
🡆 Vite transforms TypeScript and Svelte on demand and sends JavaScript/CSS to the Tauri window.
🡆 When files change, Vite updates the window through hot module replacement.
```

**Create & run documentation:**
```bash
npm run docs:dev
```

This uses **VitePress** which can combine:
- handwritten markdown
- TypeDoc (TypeScript API -> markdown)
- sveld (svelte components -> markdown)
- rustdoc (RUST API -> HTML) 

VitePress is installed via npm and its data lies in this project in `docs/vitepress`.

**Build on linux:**
```bash
$ npm run tauri -- build
$ npm run tauri build -- --runner cargo-xwin --target x86_64-pc-windows-msvc
```

Output:
- touchgrass/src-tauri/target/x86_64-pc-windows-msvc/release/bundle/nsis/touchgrass_0.1.0_x64-setup.exe
- touchgrass/src-tauri/target/release/bundle/appimage/touchgrass_0.1.0_amd64.AppImage
- touchgrass/src-tauri/target/release/bundle/rpm/touchgrass-0.1.0-1.x86_64.rpm
- touchgrass/src-tauri/target/release/bundle/deb/touchgrass_0.1.0_amd64.deb

## App files

- Storage in linux: `~/.local/share/com.fehrenworks.touchgrass/workday.json`
- Config in linux: `~/.config/com.fehrenworks.touchgrass/touchgrass.toml`
- Log in linux: `~/.local/share/com.fehrenworks.touchgrass/logs/touchgrass.log`

## See also

- [Tech Stack](docs/vitepress/tech-stack/index.md)
