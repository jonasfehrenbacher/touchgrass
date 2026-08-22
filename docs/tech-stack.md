# Tech Stack

| Part            | Technology                    | Why                                             |
| --------------- | ----------------------------- | ----------------------------------------------- |
| Desktop runtime | **Tauri 2**                   | Lightweight native desktop application          |
| UI              | **Svelte + TypeScript**       | Very simple for small reactive UIs              |
| Styling         | **CSS**                       | More than enough for this interface             |
| Native/backend  | **Rust**                      | Tauri backend; probably very little Rust needed |
| Auto-start      | **Tauri Autostart plugin**    | Start touchgrass when the PC starts             |
| Notifications   | **Tauri Notification plugin** | Alert when work time is over                    |
| Persistence     | Tauri Store / simple config   | Remember duration/settings                      |
| Build           | **Vite**                      | Standard Svelte/Tauri setup                     |

Tauri v2 vs Electron: https://www.buildmvpfast.com/blog/tauri-v2-vs-electron-desktop-apps-2026

## Versions

```bash
rustc --version
rustc 1.98.0 (88d9e12ae 2026-08-18)

cargo --version
cargo 1.98.0 (797e8a9bc 2026-08-05)

node --version
v20.19.2

npm --version
11.16.0
```

## Installs

- `sudo apt install libwebkit2gtk-4.1-dev`
- `sudo apt install librsvg2-dev`
- `curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh`
- `curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.7/install.sh | bash` (nvm)
- `npm install --save-dev vitepress@next`

## Used Tools

- `meld`