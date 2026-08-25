//! Native Tauri entry points and IPC commands for touchgrass.
//!
//! The Rust side owns native integration only. Workday rules and timer
//! calculations remain in TypeScript application modules.

mod config;
mod logger;

use logger::Logger;
use tauri::{AppHandle, Manager};
use tauri_plugin_autostart::MacosLauncher;
#[cfg(not(target_os = "windows"))]
use tauri_plugin_autostart::ManagerExt;

#[cfg(target_os = "windows")]
const WINDOWS_AUTOSTART_RUN_KEY: &str = "SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Run";
#[cfg(target_os = "windows")]
const WINDOWS_STARTUP_APPROVED_RUN_KEY: &str =
    "SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Explorer\\StartupApproved\\Run";
#[cfg(target_os = "windows")]
// Windows stores each Startup Apps enablement state as 12 bytes:
// bytes 0..4: state (`0x02 0x00 0x00 0x00` = enabled),
// bytes 4..12: FILETIME-like disable timestamp (`0` when enabled).
const WINDOWS_STARTUP_APPROVED_ENABLED: [u8; 12] = [
    0x02, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
];

/// Loads the runtime application configuration for the frontend.
#[tauri::command]
fn get_config() -> Result<config::AppConfig, String> {
    config::ConfigLoader::load()
}

/// Opens the user `touchgrass.toml` with the operating system's default handler.
#[tauri::command]
fn open_config_file() -> Result<(), String> {
    let path = config::ConfigLoader::user_config_file_path()?;
    open_file_with_system_handler(&path)
}

/// Opens the persistent application log with the operating system's default handler.
#[tauri::command]
fn open_log_file(app: AppHandle) -> Result<(), String> {
    let logger = Logger::from_app(&app)?;
    open_file_with_system_handler(logger.log_file())
}

/// Writes a frontend log entry to the persistent app log.
#[tauri::command]
fn log_message(
    app: AppHandle,
    level: String,
    category: String,
    message: String,
    details: Option<String>,
) -> Result<(), String> {
    Logger::from_app(&app)?.log(level, category, message, details)
}

fn open_file_with_system_handler(path: &std::path::Path) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        return std::process::Command::new("explorer")
            .arg(path)
            .spawn()
            .map(|_| ())
            .map_err(|error| format!("Failed to open {}: {error}", path.display()));
    }

    #[cfg(target_os = "linux")]
    {
        return std::process::Command::new("xdg-open")
            .arg(path)
            .spawn()
            .map(|_| ())
            .map_err(|error| format!("Failed to open {}: {error}", path.display()));
    }

    #[cfg(target_os = "macos")]
    {
        return std::process::Command::new("open")
            .arg(path)
            .spawn()
            .map(|_| ())
            .map_err(|error| format!("Failed to open {}: {error}", path.display()));
    }

    #[cfg(not(any(target_os = "windows", target_os = "linux", target_os = "macos")))]
    {
        Err("Opening the config file is not supported on this platform.".to_string())
    }
}

/// Applies configured native desktop integration once the app has started.
///
/// Window presentation (frameless overlay vs. setup panel) is owned by the
/// frontend, since it depends on the active view; the Rust side only applies
/// integration that must live outside the webview, such as OS autostart.
struct DesktopIntegration;

impl DesktopIntegration {
    /// Applies autostart from the loaded configuration.
    fn apply(app: &tauri::App) {
        let config = match config::ConfigLoader::load() {
            Ok(config) => config,
            Err(error) => {
                Self::log(
                    app,
                    "ERROR",
                    "config",
                    "Skipping desktop integration; config load failed.",
                    Some(&error),
                );
                return;
            }
        };

        Self::apply_autostart(app, config.system.autostart.enabled);
    }

    /// Enables or disables OS autostart to match the configured preference.
    #[cfg(target_os = "windows")]
    fn apply_autostart(app: &tauri::App, launch_on_boot: bool) {
        let result = Self::apply_windows_autostart(app, launch_on_boot);

        if let Err(error) = result {
            Self::log(
                app,
                "ERROR",
                "autostart",
                "Failed to apply Windows autostart setting.",
                Some(&error),
            );
        }
    }

    /// Enables or disables OS autostart to match the configured preference.
    #[cfg(not(target_os = "windows"))]
    fn apply_autostart(app: &tauri::App, launch_on_boot: bool) {
        let manager = app.autolaunch();

        let result = if launch_on_boot {
            manager.enable()
        } else {
            manager.disable()
        };

        if let Err(error) = result {
            Self::log(
                app,
                "ERROR",
                "autostart",
                "Failed to apply autostart setting.",
                Some(&error.to_string()),
            );
        }
    }

    #[cfg(target_os = "windows")]
    fn apply_windows_autostart(app: &tauri::App, launch_on_boot: bool) -> Result<(), String> {
        use std::{env, io};
        use winreg::enums::RegType::REG_BINARY;
        use winreg::enums::{HKEY_CURRENT_USER, KEY_SET_VALUE};
        use winreg::{RegKey, RegValue};

        let app_name = app.package_info().name.as_str();
        let hkcu = RegKey::predef(HKEY_CURRENT_USER);
        let run_key = hkcu
            .open_subkey_with_flags(WINDOWS_AUTOSTART_RUN_KEY, KEY_SET_VALUE)
            .map_err(|error| format!("failed to open Windows Run key: {error}"))?;

        if !launch_on_boot {
            match run_key.delete_value(app_name) {
                Ok(()) => {}
                Err(error) if error.kind() == io::ErrorKind::NotFound => {}
                Err(error) => return Err(format!("failed to remove Windows Run value: {error}")),
            }

            return Ok(());
        }

        let exe = env::current_exe()
            .map_err(|error| format!("failed to resolve current executable: {error}"))?;
        let command = format!("\"{}\"", exe.display());

        run_key
            .set_value(app_name, &command)
            .map_err(|error| format!("failed to write Windows Run value: {error}"))?;

        if let Ok(startup_key) =
            hkcu.open_subkey_with_flags(WINDOWS_STARTUP_APPROVED_RUN_KEY, KEY_SET_VALUE)
        {
            startup_key
                .set_raw_value(
                    app_name,
                    &RegValue {
                        vtype: REG_BINARY,
                        bytes: WINDOWS_STARTUP_APPROVED_ENABLED.to_vec(),
                    },
                )
                .map_err(|error| {
                    format!("failed to mark Windows autostart as enabled: {error}")
                })?;
        }

        Self::log(
            app,
            "INFO",
            "autostart",
            "Windows autostart registered.",
            Some(&command),
        );

        Ok(())
    }

    fn log(app: &tauri::App, level: &str, category: &str, message: &str, details: Option<&str>) {
        let handle = app.handle().clone();
        if let Ok(logger) = Logger::from_app(&handle) {
            let _ = logger.log(level, category, message, details);
        }
    }
}

/// Relaxes the minimum size request on the GTK webview.
///
/// On Linux the webview widget requests a minimum size (~230px) that window-level
/// min-size hints can't override, which stops the frameless window from shrinking
/// to small content like the timer pill. Forcing every widget's size request to
/// 1x1 lets the frontend size the window to its content on every state.
#[cfg(target_os = "linux")]
fn relax_webview_min_size(window: &tauri::WebviewWindow) -> Result<(), String> {
    use gtk::prelude::*;

    window
        .with_webview(|webview| {
            // Only relax WebKitGTK's size request.
            webview.inner().set_size_request(1, 1);
        })
        .map_err(|error| format!("failed to access webview while relaxing minimum size: {error}"))
}

#[cfg(not(target_os = "linux"))]
fn relax_webview_min_size(_window: &tauri::WebviewWindow) -> Result<(), String> {
    Ok(())
}

/// Relaxes the minimum size request for the window that invoked this command.
#[tauri::command]
fn relax_current_window_min_size(window: tauri::WebviewWindow) -> Result<(), String> {
    relax_webview_min_size(&window)
}

/// Starts the Tauri application.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_autostart::init(
            MacosLauncher::LaunchAgent,
            None,
        ))
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_store::Builder::new().build())
        .setup(|app| {
            if let Ok(logger) = Logger::from_app(&app.handle().clone()) {
                let _ = logger.log(
                    "INFO",
                    "startup",
                    "touchgrass backend setup started.",
                    None::<&str>,
                );
                let log_file = logger.log_file().clone();
                std::panic::set_hook(Box::new(move |panic_info| {
                    let logger = Logger {
                        log_file: log_file.clone(),
                    };
                    let _ = logger.log(
                        "ERROR",
                        "panic",
                        "Unhandled Rust panic.",
                        Some(panic_info.to_string()),
                    );
                }));
            }

            DesktopIntegration::apply(app);
            if let (Some(window), Some(icon)) =
                (app.get_webview_window("main"), app.default_window_icon())
            {
                if let Err(error) = relax_webview_min_size(&window) {
                    let handle = app.handle().clone();
                    if let Ok(logger) = Logger::from_app(&handle) {
                        let _ = logger.log(
                            "ERROR",
                            "window",
                            "Failed to relax main webview minimum size.",
                            Some(error),
                        );
                    }
                }
                let _ = window.set_icon(icon.clone());
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_config,
            open_config_file,
            open_log_file,
            log_message,
            relax_current_window_min_size
        ])
        .run(tauri::generate_context!())
        .expect("failed to run touchgrass");
}
