# Development Environment

This page describes the local tools needed to work on touchgrass.

The exact versions below are the currently observed local versions, not strict minimum versions. Prefer the versions locked by the project files where possible:

- npm dependencies are locked by `package-lock.json`.
- Rust dependencies are locked by `src-tauri/Cargo.lock`.
- Tauri system dependencies still need to be installed through the operating system.

## Required System Packages

On Debian or Ubuntu, Tauri 2 needs WebKitGTK and related native build packages.

```bash
sudo apt update
sudo apt install libwebkit2gtk-4.1-dev \
  build-essential \
  curl \
  wget \
  file \
  libxdo-dev \
  libssl-dev \
  libayatana-appindicator3-dev \
  librsvg2-dev
```

| Package | Purpose |
| --- | --- |
| `libwebkit2gtk-4.1-dev` | Provides the WebKitGTK development files used by the Linux WebView. |
| `build-essential` | Provides C/C++ compiler tools needed to build native dependencies. |
| `curl` | Downloads installer scripts and release assets from the command line. |
| `wget` | Downloads files from the command line when tooling expects `wget`. |
| `file` | Detects file types during native build and packaging steps. |
| `libxdo-dev` | Provides X11 automation bindings used by desktop integration dependencies. |
| `libssl-dev` | Provides OpenSSL development files for Rust crates that need TLS support. |
| `libayatana-appindicator3-dev` | Provides app indicator support used by Linux tray/status integrations. |
| `librsvg2-dev` | Provides SVG rendering support used by icon and asset handling. |

For other Linux distributions, follow the official Tauri prerequisites.

## Language Toolchains

Install Rust through `rustup`:

```bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
```

Use Node.js through `nvm` or another Node version manager:

```bash
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.7/install.sh | bash
```

After installing Node.js, install project dependencies from the lockfile:

```bash
npm install
```

## Tool Versions

These are the versions currently used locally:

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

## Project Dependencies

Project dependencies should be installed through npm, not by manually copying packages:

```bash
npm install
```

Documentation dependencies are already listed in `package.json`:

- `vitepress`
- `typedoc`
- `typedoc-plugin-markdown`
- `typedoc-vitepress-theme`

Do not rerun one-off install commands such as `npm install --save-dev vitepress@next` unless the project intentionally updates documentation tooling.

## Verification

Use these commands to check the environment:

```bash
npm run build
npm run docs:build
npm run tauri -- build
```

For normal desktop development:

```bash
npm run tauri -- dev
```

## Optional Local Tools

These tools are useful locally but are not project requirements:

- `meld` for visual diffs.

## References

- [Tauri prerequisites](https://tauri.app/start/prerequisites/)
- [Rust installation](https://www.rust-lang.org/tools/install)
- [nvm](https://github.com/nvm-sh/nvm)
