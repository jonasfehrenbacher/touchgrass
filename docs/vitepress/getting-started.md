# Getting Started

::: warning
On Linux, `npm run tauri -- dev` can fail if the Tauri system packages are missing. Install the packages listed in [Development Environment](/development-environment).
:::

## Prerequisites

Before running touchgrass, install:

- Node.js and npm,
- Rust and Cargo,
- Tauri system packages for your operating system.

See [Development Environment](/development-environment) for exact package names and setup details.

## Install Dependencies

```bash
npm install
```

## Run The Desktop App

::: tip
For normal development, use `npm run tauri -- dev`.
:::

```bash
npm run tauri -- dev
```

This command starts the Vite frontend dev server and the Tauri desktop app. You do not need to manually open a webserver.

## Run Frontend Only

::: warning
`npm run dev` does not start the native Tauri shell. Use it only when desktop behavior is not relevant.
:::

```bash
npm run dev
```

Use this only when you want to inspect the frontend in a browser-like environment. It does not start the desktop app shell.

## Build Frontend Only

```bash
npm run build
```

This creates `dist/`.

## Build Desktop App

Before a release build, update the app version with the [Version Bump](/version-bump) checklist.

```bash
npm run tauri -- build
```

This runs the frontend build first, then builds and bundles the Tauri app.

**Building Windows on linux:**

```bash
$ npm run tauri -- build --runner cargo-xwin --target x86_64-pc-windows-msvc
```

**Output:**
- touchgrass/src-tauri/target/x86_64-pc-windows-msvc/release/bundle/nsis/touchgrass_1.1.0_x64-setup.exe
- touchgrass/src-tauri/target/release/bundle/appimage/touchgrass_1.1.0_amd64.AppImage
- touchgrass/src-tauri/target/release/bundle/rpm/touchgrass-1.1.0-1.x86_64.rpm
- touchgrass/src-tauri/target/release/bundle/deb/touchgrass_1.1.0_amd64.deb

## Release Signing

GitHub Actions uses the same Tauri updater signing key for the AppImage and the Windows installer. It signs each update artifact and binds its version to the signature. Each update-capable build contains the public key, which touchgrass uses to verify the download and its version before installing it.

Reuse the configured key for releases so existing installations can verify their updates. If you are setting up release signing for the first time, generate the key outside the repository and keep a secure backup.

```bash
npm run tauri -- signer generate --write-keys ~/.tauri/touchgrass.key
```

In the GitHub repository’s **Settings → Secrets and variables → Actions**, set the repository variable `TOUCHGRASS_UPDATER_PUBLIC_KEY` to the contents of `touchgrass.key.pub`. Store the contents of `touchgrass.key` in the repository secret `TAURI_SIGNING_PRIVATE_KEY`. If you set a password, store it in `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`.

The workflow verifies both signatures and signed versions, includes them in `latest.json`, and compares the SHA-256 digests of the uploaded assets with `SHA256SUMS` before publishing.

### Verify Windows Updates

Use a Windows VM with two increasing build versions, a disposable updater key, and a private HTTPS endpoint serving the updater manifest and the signed installer. Set `bundle.createUpdaterArtifacts` and `plugins.updater.requireSignedVersion` to `true`. Point `plugins.updater.endpoints` at the private manifest and set `plugins.updater.pubkey` to the disposable public key.

1. Install the older build, confirm the direct-download prompt, and enable automatic checks. Change and save a setting, then start a workday.
2. Serve the newer version. Confirm that **Settings → General → Updates** offers **Install update**. Leave it unclicked and confirm that the installer stays closed.
3. Try a broken installer URL, altered installer bytes, and a manifest version that differs from the signed version. Confirm each failure offers a retry and leaves the current app running.
4. Restore the valid manifest and installer. Retry and confirm progress, installer launch, and restoration of the saved settings and workday after the update.
5. From a snapshot of the older standalone installation, reinstall the older build with the direct-download prompt declined. Repeat with silent and passive installs. Confirm that each shows the newer version and directs you to the original installation source.

## Documentation

Start the documentation site:

```bash
npm run docs:dev
```

Build the documentation site:

```bash
npm run docs:build
```

Both commands generate the TypeScript API docs before running VitePress.

## Type Checking

You do not need to run `tsc -w`. Vite handles TypeScript transpilation while serving and building.

For Svelte and TypeScript diagnostics, use:

```bash
node node_modules/svelte-check/bin/svelte-check --tsconfig ./tsconfig.json
```
