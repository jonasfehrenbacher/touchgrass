## Tauri 2 Log

This is a history log about the commands I used to setting this project up.

## npm create tauri-app@latest

```bash
jonas@jonas-lp:~/Desktop/tmp$ npm create tauri-app@latest
npm warn Unknown builtin config "globalignorefile". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.
Need to install the following packages:
create-tauri-app@4.6.2
Ok to proceed? (y) 

> npx
> "create-tauri-app"

✔ Project name · touchgrass
✔ Identifier · com.fehrenworks.touchgrass
✔ Choose which language to use for your frontend · TypeScript / JavaScript - (pnpm, yarn, npm, deno, bun)
✔ Choose your package manager · npm
✔ Choose your UI template · Svelte - (https://svelte.dev/)
✔ Choose your UI flavor · TypeScript

Template created!

Your system is missing dependencies (or they do not exist in $PATH):
╭────────────────────┬─────────────────────────────────────────────────────╮
│ webkit2gtk & rsvg2 │ Visit https://tauri.app/guides/prerequisites/#linux │
╰────────────────────┴─────────────────────────────────────────────────────╯

Make sure you have installed the prerequisites for your OS: https://tauri.app/start/prerequisites/, then run:
  cd touchgrass
  npm install
  npm run tauri android init

For Desktop development, run:
  npm run tauri dev

For Android development, run:
  npm run tauri android dev
```

## Other installs

```bash
$ sudo apt install libwebkit2gtk-4.1-dev
$ sudo apt install librsvg2-dev
$ curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
$ curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.7/install.sh | bash
$ npm install --save-dev vitepress@next
$ npm install --save-dev typedoc typedoc-plugin-markdown typedoc-vitepress-theme
```

## Setup to compile for windows on linux

```bash
$ rustup target add x86_64-pc-windows-msvc
$ cargo install --locked cargo-xwin
sudo apt install clang lld llvm nsis
$ npm run tauri build -- --runner cargo-xwin --target x86_64-pc-windows-msvc
```