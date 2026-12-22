# Version Bump

If the release version has changed, update the version metadata and commit the changes before tagging. The tag must match the committed version.

```bash
npm run version:bump -- 1.0.0
```

```bash
git add package.json package-lock.json src-tauri/Cargo.toml src-tauri/Cargo.lock src-tauri/tauri.conf.json
git status
git commit -m "chore: version bump to 1.0.0"
git push
```

The release build should produce artifacts with the new version in the filename:

- `touchgrass_1.0.0_x64-setup.exe`
- `touchgrass_1.0.0_amd64.AppImage`
- `touchgrass-1.0.0-1.x86_64.rpm`
- `touchgrass_1.0.0_amd64.deb`

Create and push the matching tag. GitHub Actions builds and publishes the release.

```bash
git tag 1.0.0
git push origin 1.0.0
```

## Repository secret key and variable

The AppImage and Windows installer share the existing Tauri updater signing key. If you are setting up release signing for the first time, generate the key. 

Execute the following command inside the touchgrass project:

```bash
mkdir -p ~/.tauri
npm run tauri -- signer generate --write-keys ~/.tauri/touchgrass.key
```

Add this entzries to Github:

| Where | Name | Value |
|---|---|---|
| **Secrets → New repository secret** | `TAURI_SIGNING_PRIVATE_KEY` | Contents of `~/.tauri/touchgrass.key` |
| **Secrets → New repository secret** | `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` | The password you chose, if any |
| **Variables → New repository variable** | `TOUCHGRASS_UPDATER_PUBLIC_KEY` | Contents of `~/.tauri/touchgrass.key.pub` |

## Build Release Artifacts Manually (not recommended)

Build the Linux desktop packages:

```bash
npm run tauri -- build
```

Build the Windows installer from Linux:

```bash
npm run tauri -- build --runner cargo-xwin --target x86_64-pc-windows-msvc
```

## In-app Updates

GitHub Actions publishes `latest.json` alongside the release packages. It lists the release version, download URLs, and signatures for the Windows installer and Linux AppImage.

When automatic checks are enabled, update-capable builds read this file from the latest GitHub release. Confirmed standalone Windows installs offer **Install update** under **Settings → General → Updates**. The AppImage offers **Install and restart** on the setup screen. After the user clicks, touchgrass downloads the matching package and verifies its signature and signed version before installation.