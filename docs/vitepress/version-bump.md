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

## Publish a Release

After committing the version bump, create and push a tag using the same version, such as `1.1.0`.

```bash
git tag 1.1.0
git push origin 1.1.0
```

The **Release packages** workflow checks the tag against the version files and builds the Windows installer and Linux packages. It attaches all four packages to a draft for that tag and publishes the release after the uploads succeed. If a build or upload fails, check the job log in **Actions** and rerun the failed jobs after resolving the cause. The workflow reuses an existing draft for the tag.

## Build Release Artifacts Locally

Build the Linux desktop packages:

```bash
npm run tauri -- build
```

Build the Windows installer from Linux:

```bash
npm run tauri -- build --runner cargo-xwin --target x86_64-pc-windows-msvc
```
