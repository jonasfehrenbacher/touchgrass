//! Release checks and signed AppImage installation.

use crate::config::ConfigLoader;
use serde::{Deserialize, Serialize};
use std::{sync::Mutex, time::Duration};
use tauri::{Emitter, Manager, State, WebviewWindow};

#[cfg(target_os = "linux")]
use {
    std::path::Path,
    tauri::{utils::config::BundleType, utils::platform::bundle_type},
    tauri_plugin_updater::{Update, UpdaterExt},
};

const LATEST_RELEASE_URL: &str =
    "https://api.github.com/repos/jonasfehrenbacher/touchgrass/releases/latest";
const UPDATE_INFO_EVENT: &str = "touchgrass-update-info";

#[derive(Default)]
pub struct UpdateStatus(Mutex<UpdateCheck>);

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
pub struct UpdateInfo {
    current_version: String,
    check: UpdateCheck,
    can_install: bool,
}

#[derive(Deserialize)]
struct GitHubRelease {
    tag_name: String,
}

#[cfg(target_os = "linux")]
#[derive(Default)]
struct PendingUpdate(Mutex<Option<Update>>);

#[cfg(target_os = "linux")]
pub fn setup(app: &tauri::App) -> tauri::Result<()> {
    if matches!(bundle_type(), Some(BundleType::AppImage))
        && app
            .env()
            .appimage
            .as_deref()
            .is_some_and(|path| Path::new(path).is_file())
        && app.config().plugins.0.contains_key("updater")
    {
        app.handle()
            .plugin(tauri_plugin_updater::Builder::new().build())?;
        app.manage(PendingUpdate::default());
    }
    Ok(())
}

fn can_install(window: &WebviewWindow) -> bool {
    #[cfg(target_os = "linux")]
    return window.try_state::<PendingUpdate>().is_some();

    #[cfg(not(target_os = "linux"))]
    {
        let _ = window;
        false
    }
}

impl UpdateStatus {
    fn info(&self, window: &WebviewWindow) -> UpdateInfo {
        UpdateInfo {
            current_version: window.package_info().version.to_string(),
            check: self.0.lock().unwrap().clone(),
            can_install: can_install(window),
        }
    }

    fn publish(&self, window: &WebviewWindow, check: UpdateCheck) -> UpdateInfo {
        *self.0.lock().unwrap() = check;
        let info = self.info(window);
        let _ = window.emit_to("settings", UPDATE_INFO_EVENT, &info);
        info
    }
}

#[tauri::command]
pub fn get_update_info(window: WebviewWindow, status: State<'_, UpdateStatus>) -> UpdateInfo {
    status.info(&window)
}

fn updates_enabled(window: &WebviewWindow) -> Result<bool, String> {
    Ok(window.label() == "main"
        && ConfigLoader::load_settings()?
            .config
            .system
            .updates
            .check_automatically)
}

async fn newer_version(window: &WebviewWindow) -> Result<Option<String>, String> {
    #[cfg(target_os = "linux")]
    if let Some(pending) = window.try_state::<PendingUpdate>() {
        let update = window
            .updater_builder()
            .timeout(Duration::from_secs(10))
            .build()
            .map_err(|error| error.to_string())?
            .check()
            .await
            .map_err(|error| error.to_string())?;
        let version = update.as_ref().map(|candidate| candidate.version.clone());
        *pending.0.lock().unwrap() = update;
        return Ok(version);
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
        if !updates_enabled(&window)? {
            return Ok(UpdateCheck::NotChecked);
        }

        status.publish(&window, UpdateCheck::Checking);
        let version = newer_version(&window).await?;
        if !updates_enabled(&window)? {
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
pub async fn install_update(window: WebviewWindow, version: String) -> Result<(), String> {
    #[cfg(target_os = "linux")]
    {
        let pending = window
            .try_state::<PendingUpdate>()
            .ok_or("In-app updates are unavailable for this package.")?;
        if !updates_enabled(&window)? {
            return Err("Application update checks are disabled.".into());
        }

        let mut update = pending
            .0
            .lock()
            .unwrap()
            .take_if(|candidate| candidate.version == version)
            .ok_or("The requested update is no longer available.")?;
        update.timeout = Some(Duration::from_secs(300));

        // Tauri verifies the download signature before replacing the AppImage.
        if let Err(error) = update.download_and_install(|_, _| {}, || {}).await {
            pending.0.lock().unwrap().get_or_insert(update);
            return Err(error.to_string());
        }
        window.app_handle().restart();
    }

    #[cfg(not(target_os = "linux"))]
    {
        let _ = (window, version);
        Err("In-app updates are unavailable for this package.".into())
    }
}
