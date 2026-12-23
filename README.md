<h1 align="center">
  <img src="src-tauri/icons/32x32.png" width="30" height="30" alt="" align="absmiddle">
  Log off on time.
</h1>

<p align="center">
  <strong>touchgrass</strong> is a workday timer for Windows and Linux that nudges you when it's time to stop.
</p>

<p align="center">
  <a href="https://github.com/jonasfehrenbacher/touchgrass/releases/latest"><img src="images/preview/download.png" width="220" height="44" alt="Download touchgrass for Windows and Linux"></a>
</p>

<p align="center">
  <a href="images/preview/workday.webp">
    <picture>
      <source media="(max-width: 460px)" srcset="images/preview/workday-mobile.webp">
      <img src="images/preview/workday.webp" width="780" alt="The touchgrass setup window shows the planned end time. After starting, a small countdown sits in the bottom-left corner of the desktop.">
    </picture>
  </a>
</p>

## How it works

1. **Set your hours.** Pick a start time and how long you plan to work. touchgrass shows when your session will end before you start it.
2. **See what's left.** A compact countdown stays visible while you work and keeps the correct time after sleep or restart.
3. **Call it a day.** A popup, notification, and optional chime mark the end of your workday. If you keep working, the timer counts up and grass can grow around the edges of your screen.

## Install touchgrass

Choose a package under **Assets** on the [latest release](https://github.com/jonasfehrenbacher/touchgrass/releases/latest).

| System | Package |
| --- | --- |
| Windows (x64) | `-setup.exe` installer |
| Linux (x86-64) | `.deb` for Debian and Ubuntu, `.rpm` for RPM-based distributions, or `.AppImage` as a standalone download |

For the AppImage, make the downloaded file executable before opening it.

### Verify your download

Download `SHA256SUMS` from the same release as your package and put both files in the same folder. Run the command for your system from that folder.

- **Linux** — Run `sha256sum --check --ignore-missing SHA256SUMS` and confirm your package is listed as `OK`.
- **Windows** — Run `Get-FileHash -Algorithm SHA256 -LiteralPath 'your-installer.exe'` in PowerShell, replacing `your-installer.exe` with the downloaded filename. Compare the hash with the line for that filename in `SHA256SUMS`. The letters can differ in case.

### Application updates

**Settings → General → Updates** shows the installed version and update status. Turn on **Check for updates automatically** and save. touchgrass checks at launch and then daily until it finds an update. The status shows whether you’re up to date, a newer version is available, or the check couldn’t finish.

On Windows, if you downloaded `setup.exe` directly from GitHub Releases, choose **Yes** when the installer asks where you got it. When a newer version is available, choose **Install update** under **Settings → General → Updates**. touchgrass downloads and verifies the update before opening the installer. Your saved settings and workday carry over. If the download or verification fails, choose **Retry update**.

Existing standalone Windows users can run the new GitHub installer once to confirm their installation source. If you installed through a package manager or the installation source is unknown, the app shows the available version and directs you to your original source. Debian and RPM users should also update through their original source.

On the update-capable Linux AppImage, choose **Install and restart** on the setup screen between workdays. touchgrass verifies the signed update before installing.

## Make it yours

Use the gear icon on the setup screen to set your default workday length, theme, timer display, grass border, and end-of-day alerts. Saved changes take effect immediately and are stored in `touchgrass.toml`. For custom palettes, timer color tiers, and other advanced options, select **Open TOML file** and restart touchgrass after editing the file.

On Windows and supported Linux desktops, enable **Show system tray icon** in **Settings → Timer & display** and save. You can also set `system.display.show_tray_icon = true` in `touchgrass.toml` before starting touchgrass. The tray menu shows the session status and countdown. **Hide timer** minimizes the timer while the workday keeps running. Use **Show timer**, the taskbar, or your window switcher to bring it back. **Finish workday…** opens the normal confirmation.

On Linux, the icon needs an AppIndicator-compatible tray. Some desktops, including GNOME, may need an extension for tray support. The timer still works from its overlay when the icon is unavailable.

touchgrass works offline and saves your active workday locally.

<details>
<summary>App files on Windows</summary>

| File | Location |
| --- | --- |
| Configuration | `%APPDATA%\com.fehrenworks.touchgrass\touchgrass.toml` |
| Saved workday | `%APPDATA%\com.fehrenworks.touchgrass\workday.json` |
| Log | `%APPDATA%\com.fehrenworks.touchgrass\logs\touchgrass.log` |

</details>

<details>
<summary>App files on Linux</summary>

| File | Location |
| --- | --- |
| Configuration | `~/.config/com.fehrenworks.touchgrass/touchgrass.toml` |
| Saved workday | `~/.local/share/com.fehrenworks.touchgrass/workday.json` |
| Log | `~/.local/share/com.fehrenworks.touchgrass/logs/touchgrass.log` |

</details>

## Build and contribute

Install Node.js, Rust, and the Tauri system dependencies listed in the [development environment guide](docs/vitepress/development-environment.md).

```bash
npm ci
npm run tauri -- dev
```

Build desktop packages with `npm run tauri -- build`. For Windows cross-compilation and the local documentation site, see the [developer guide](docs/vitepress/getting-started.md).

For bug reports or feature ideas, [open an issue](https://github.com/jonasfehrenbacher/touchgrass/issues). If you're sending a pull request, test your change in the desktop app and include the steps you used to verify it. For a tour of the code, see the [architecture guide](docs/vitepress/architecture.md).

## License

This project is licensed under the GNU General Public
License v3.0. See the [LICENSE](LICENSE) file for details.