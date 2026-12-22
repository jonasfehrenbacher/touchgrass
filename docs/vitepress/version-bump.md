# Version Bump

Set the next release version with one command from the repository root.

```bash
npm run version:bump -- 1.4.2
```

The command updates the app version in `package.json`, `package-lock.json`, `src-tauri/Cargo.toml`, `src-tauri/Cargo.lock`, and `src-tauri/tauri.conf.json`. Review and commit the metadata changes before tagging.

The release build should produce artifacts with the new version in the filename:

- `touchgrass_1.4.2_x64-setup.exe`
- `touchgrass_1.4.2_amd64.AppImage`
- `touchgrass-1.4.2-1.x86_64.rpm`
- `touchgrass_1.4.2_amd64.deb`

## Publish a Release

Before publishing the first AppImage with in-app updates, generate a Tauri updater signing key outside the repository. Keep a secure backup of the private key and its password. Use the same key for future updates so existing installations can verify them.

```bash
npm run tauri -- signer generate --write-keys ~/.tauri/touchgrass.key
```

In the GitHub repository’s **Settings → Secrets and variables → Actions**, add the contents of `touchgrass.key.pub` as the repository variable `TOUCHGRASS_UPDATER_PUBLIC_KEY`. Add the contents of `touchgrass.key` as the repository secret `TAURI_SIGNING_PRIVATE_KEY`. Add `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` as a repository secret if you set a password.

After committing the version bump, create and push a tag using the same version.

```bash
git tag 1.4.2
git push origin 1.4.2
```

The **Release packages** workflow checks the tag against the version files and builds the Windows installer and Linux packages. It signs the AppImage and verifies the signature against the public key. It uploads the four packages, the updater’s `latest.json`, and `SHA256SUMS` to a draft for that tag. It verifies GitHub's SHA-256 digest for each upload before publishing. If a build, upload, or verification fails, check the job log in **Actions** and rerun the failed jobs after resolving the cause. The workflow reuses an existing draft for the tag.

## Build Release Artifacts Locally

Build the Linux desktop packages:

```bash
npm run tauri -- build
```

Build the Windows installer from Linux:

```bash
npm run tauri -- build --runner cargo-xwin --target x86_64-pc-windows-msvc
```
