# Version Bump

Use this checklist when preparing a release with a new app version.

For `1.1.0`, update these files:

| File | Value |
| --- | --- |
| `package.json` | `"version": "1.1.0"` |
| `package-lock.json` | root `"version": "1.1.0"` and `packages[""].version: "1.1.0"` |
| `src-tauri/Cargo.toml` | `version = "1.1.0"` |
| `src-tauri/Cargo.lock` | `[[package]] name = "touchgrass"` package `version = "1.1.0"` |
| `src-tauri/tauri.conf.json` | `"version": "1.1.0"` |

Do not change dependency versions unless the release actually updates dependencies.

## Check The Version

After changing the files, verify that the app metadata is aligned:

```bash
grep -RIn '"version": "1.1.0"\|version = "1.1.0"' \
  package.json \
  package-lock.json \
  src-tauri/Cargo.toml \
  src-tauri/Cargo.lock \
  src-tauri/tauri.conf.json
```

The release build should produce artifacts with the new version in the filename:

- `touchgrass_1.1.0_x64-setup.exe`
- `touchgrass_1.1.0_amd64.AppImage`
- `touchgrass-1.1.0-1.x86_64.rpm`
- `touchgrass_1.1.0_amd64.deb`

## Build Release Artifacts

Build the Linux desktop packages:

```bash
npm run tauri -- build
```

Build the Windows installer from Linux:

```bash
npm run tauri -- build --runner cargo-xwin --target x86_64-pc-windows-msvc
```
