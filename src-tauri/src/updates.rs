//! Release checks and signed updates for standalone desktop packages.

use crate::config::ConfigLoader;
use serde::{Deserialize, Serialize};
use std::{sync::Mutex, time::Duration};
use tauri::{Emitter, Manager, State, WebviewWindow};

#[cfg(any(target_os = "linux", target_os = "windows"))]
use {
    tauri::{utils::config::BundleType, utils::platform::bundle_type},
    tauri_plugin_updater::{Update, UpdaterExt},
};

const LATEST_RELEASE_URL: &str =
    "https://api.github.com/repos/jonasfehrenbacher/touchgrass/releases/latest";
const UPDATE_INFO_EVENT: &str = "touchgrass-update-info";

#[derive(Default)]
pub struct UpdateStatus {
    check: Mutex<UpdateCheck>,
    installation: Mutex<Installation>,
}

#[derive(Clone, Default, Serialize)]
#[serde(tag = "status", rename_all = "camelCase")]
enum UpdateCheck {
    #[default]
    NotChecked,
    Checking,
    UpToDate,
    Available {
        version: String,
    },
    Failed,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
enum InstallMethod {
    Manual,
    #[cfg(target_os = "linux")]
    AppImage,
    #[cfg(target_os = "windows")]
    Windows,
}

#[derive(Clone, Copy, Default, PartialEq, Serialize)]
#[serde(tag = "status", rename_all = "camelCase")]
enum Installation {
    #[default]
    Idle,
    #[cfg(target_os = "windows")]
    Preparing,
    #[cfg(target_os = "windows")]
    Downloading { percent: Option<u64> },
    #[cfg(target_os = "windows")]
    Verifying,
    #[cfg(target_os = "windows")]
    Launching,
    #[cfg(target_os = "windows")]
    Failed,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateInfo {
    current_version: String,
    check: UpdateCheck,
    install_method: InstallMethod,
    installation: Installation,
}

#[derive(Deserialize)]
struct GitHubRelease {
    tag_name: String,
}

#[cfg(any(target_os = "linux", target_os = "windows"))]
#[derive(Default)]
struct StandaloneUpdater {
    #[cfg(target_os = "linux")]
    pending: Mutex<Option<Update>>,
}

#[cfg(any(target_os = "linux", target_os = "windows"))]
pub fn setup(app: &tauri::App) -> tauri::Result<()> {
    #[cfg(target_os = "linux")]
    let standalone = matches!(bundle_type(), Some(BundleType::AppImage))
        && app
            .env()
            .appimage
            .as_deref()
            .is_some_and(|path| std::path::Path::new(path).is_file());
    #[cfg(target_os = "windows")]
    let standalone = is_standalone_windows(&app.package_info().version.to_string())
        && app
            .config()
            .plugins
            .0
            .get("updater")
            .and_then(|config| config["requireSignedVersion"].as_bool())
            == Some(true);

    if standalone && app.config().plugins.0.contains_key("updater") {
        app.handle()
            .plugin(tauri_plugin_updater::Builder::new().build())?;
        app.manage(StandaloneUpdater::default());
    }
    Ok(())
}

#[cfg(target_os = "windows")]
fn is_standalone_windows(version: &str) -> bool {
    use winreg::{enums::HKEY_CURRENT_USER, RegKey};

    if !matches!(bundle_type(), Some(BundleType::Nsis)) {
        return false;
    }

    // The per-user installer records consent in its uninstall entry for this exact version and path.
    let registered_exe = || -> std::io::Result<_> {
        let key = RegKey::predef(HKEY_CURRENT_USER)
            .open_subkey(r"Software\Microsoft\Windows\CurrentVersion\Uninstall\touchgrass")?;
        if key.get_value::<String, _>("TouchgrassStandaloneVersion")? != version
            || key.get_value::<String, _>("DisplayVersion")? != version
        {
            return Ok(None);
        }
        let location: String = key.get_value("InstallLocation")?;
        let directory = std::path::Path::new(location.trim_matches('"'));
        if !directory.is_absolute() || !directory.join("uninstall.exe").is_file() {
            return Ok(None);
        }
        Ok(Some(directory.join("touchgrass.exe").canonicalize()?))
    };

    matches!(
        (registered_exe(), std::env::current_exe().and_then(std::fs::canonicalize)),
        (Ok(Some(registered)), Ok(running)) if registered == running
    )
}

fn install_method(_window: &WebviewWindow) -> InstallMethod {
    #[cfg(target_os = "linux")]
    if _window.try_state::<StandaloneUpdater>().is_some() {
        return InstallMethod::AppImage;
    }

    #[cfg(target_os = "windows")]
    if _window.try_state::<StandaloneUpdater>().is_some()
        && is_standalone_windows(&_window.package_info().version.to_string())
    {
        return InstallMethod::Windows;
    }

    InstallMethod::Manual
}

impl UpdateStatus {
    fn info(&self, window: &WebviewWindow) -> UpdateInfo {
        UpdateInfo {
            current_version: window.package_info().version.to_string(),
            check: self.check.lock().unwrap().clone(),
            install_method: install_method(window),
            installation: *self.installation.lock().unwrap(),
        }
    }

    fn publish(&self, window: &WebviewWindow, check: UpdateCheck) -> UpdateInfo {
        *self.check.lock().unwrap() = check;
        self.emit(window)
    }

    fn emit(&self, window: &WebviewWindow) -> UpdateInfo {
        let info = self.info(window);
        let _ = window.emit_to("settings", UPDATE_INFO_EVENT, &info);
        info
    }
}

#[tauri::command]
pub fn get_update_info(window: WebviewWindow, status: State<'_, UpdateStatus>) -> UpdateInfo {
    status.info(&window)
}

fn updates_enabled() -> Result<bool, String> {
    Ok(ConfigLoader::load_settings()?
        .config
        .system
        .updates
        .check_automatically)
}

#[cfg(any(target_os = "linux", target_os = "windows"))]
async fn find_update(window: &WebviewWindow) -> Result<Option<Update>, String> {
    let builder = window.updater_builder().timeout(Duration::from_secs(10));
    // Tauri runs its exit hook before ShellExecuteW. Keep the windows and their
    // resources available if Windows refuses to launch the installer.
    #[cfg(target_os = "windows")]
    let builder = builder
        .installer_arg("/TGSTANDALONEUPDATE")
        .on_before_exit(|| {});
    builder
        .build()
        .map_err(|error| error.to_string())?
        .check()
        .await
        .map_err(|error| error.to_string())
}

async fn newer_version(window: &WebviewWindow) -> Result<Option<String>, String> {
    #[cfg(target_os = "linux")]
    if let Some(updater) = window.try_state::<StandaloneUpdater>() {
        let update = find_update(window).await?;
        let version = update.as_ref().map(|candidate| candidate.version.clone());
        *updater.pending.lock().unwrap() = update;
        return Ok(version);
    }

    #[cfg(target_os = "windows")]
    if matches!(install_method(window), InstallMethod::Windows) {
        return Ok(find_update(window).await?.map(|update| update.version));
    }

    let release = latest_github_release()
        .await
        .map_err(|error| error.to_string())?;
    let current = &window.package_info().version;
    let tag = release
        .tag_name
        .strip_prefix('v')
        .unwrap_or(&release.tag_name);
    let latest = tag
        .parse()
        .map_err(|_| "The latest release tag is not a version.")?;
    Ok(current.lt(&latest).then(|| latest.to_string()))
}

async fn latest_github_release() -> reqwest::Result<GitHubRelease> {
    // Use the same TLS provider as the Tauri updater, including on packages where it is disabled.
    if rustls::crypto::CryptoProvider::get_default().is_none() {
        #[allow(deprecated)]
        let _ = rustls::crypto::ring::default_provider().install_default();
    }
    reqwest::Client::builder()
        .https_only(true)
        .timeout(Duration::from_secs(10))
        .user_agent(concat!("touchgrass/", env!("CARGO_PKG_VERSION")))
        .build()?
        .get(LATEST_RELEASE_URL)
        .send()
        .await?
        .error_for_status()?
        .json()
        .await
}

#[tauri::command]
pub async fn check_for_update(
    window: WebviewWindow,
    status: State<'_, UpdateStatus>,
) -> Result<UpdateInfo, String> {
    if window.label() != "main" {
        return Ok(status.info(&window));
    }

    let result = async {
        if !updates_enabled()? {
            return Ok(UpdateCheck::NotChecked);
        }

        status.publish(&window, UpdateCheck::Checking);
        let version = newer_version(&window).await?;
        if !updates_enabled()? {
            return Ok(UpdateCheck::NotChecked);
        }

        Ok(match version {
            Some(version) => UpdateCheck::Available { version },
            None => UpdateCheck::UpToDate,
        })
    }
    .await;

    match result {
        Ok(check) => Ok(status.publish(&window, check)),
        Err(error) => {
            status.publish(&window, UpdateCheck::Failed);
            Err(error)
        }
    }
}

#[tauri::command]
pub async fn install_update(
    window: WebviewWindow,
    _status: State<'_, UpdateStatus>,
    version: String,
) -> Result<(), String> {
    #[cfg(target_os = "linux")]
    {
        let updater = window
            .try_state::<StandaloneUpdater>()
            .ok_or("In-app updates are unavailable for this package.")?;
        if window.label() != "main" || !updates_enabled()? {
            return Err("Application update checks are disabled.".into());
        }

        let mut update = updater
            .pending
            .lock()
            .unwrap()
            .take_if(|candidate| candidate.version == version)
            .ok_or("The requested update is no longer available.")?;
        update.timeout = Some(Duration::from_secs(300));

        // Tauri verifies the download signature before replacing the AppImage.
        if let Err(error) = update.download_and_install(|_, _| {}, || {}).await {
            updater.pending.lock().unwrap().get_or_insert(update);
            return Err(error.to_string());
        }
        window.app_handle().restart();
    }

    #[cfg(target_os = "windows")]
    return install_windows_update(window, _status.inner(), version).await;

    #[cfg(not(any(target_os = "linux", target_os = "windows")))]
    {
        let _ = (window, version);
        Err("In-app updates are unavailable for this package.".into())
    }
}

#[cfg(target_os = "windows")]
async fn install_windows_update(
    window: WebviewWindow,
    status: &UpdateStatus,
    version: String,
) -> Result<(), String> {
    if window.label() != "settings"
        || !updates_enabled()?
        || !matches!(install_method(&window), InstallMethod::Windows)
    {
        return Err("In-app installation is unavailable for this installation.".into());
    }
    if !matches!(&*status.check.lock().unwrap(), UpdateCheck::Available { version: available } if *available == version)
    {
        return Err("The requested update is no longer available.".into());
    }
    {
        let mut installation = status.installation.lock().unwrap();
        if !matches!(*installation, Installation::Idle | Installation::Failed) {
            return Err("An update installation is already in progress.".into());
        }
        *installation = Installation::Preparing;
    }
    status.emit(&window);

    let progress = |next| {
        let mut installation = status.installation.lock().unwrap();
        if *installation != next {
            *installation = next;
            drop(installation);
            status.emit(&window);
        }
    };
    let result = async {
        // Refresh the manifest on every attempt so a retry can pick up a corrected asset.
        let update = find_update(&window).await?;
        let Some(mut update) = update else {
            status.publish(&window, UpdateCheck::UpToDate);
            return Ok(());
        };
        if update.version != version {
            status.publish(
                &window,
                UpdateCheck::Available {
                    version: update.version,
                },
            );
            return Ok(());
        }
        update.timeout = Some(Duration::from_secs(300));
        progress(Installation::Downloading { percent: None });
        let mut received = 0u64;
        let installer = update
            .download(
                |chunk, total| {
                    received += chunk as u64;
                    let percent = total
                        .filter(|&total| total > 0)
                        .map(|total| (received.saturating_mul(100) / total).min(100));
                    progress(Installation::Downloading { percent });
                },
                || progress(Installation::Verifying),
            )
            .await
            .map_err(|error| error.to_string())?;

        if !updates_enabled()? || !matches!(install_method(&window), InstallMethod::Windows) {
            return Err("In-app installation is no longer available.".into());
        }
        progress(Installation::Launching);
        // The download returned only after Tauri verified the asset and its signed version.
        update.install(installer).map_err(|error| error.to_string())
    }
    .await;

    progress(if result.is_ok() {
        Installation::Idle
    } else {
        Installation::Failed
    });
    result
}
