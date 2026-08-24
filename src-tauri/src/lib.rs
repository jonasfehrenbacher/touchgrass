//! Native Tauri entry points and IPC commands for touchgrass.
//!
//! The Rust side owns native integration only. Workday rules and timer
//! calculations remain in TypeScript application modules.

mod config;
mod logger;

use logger::Logger;
use tauri::{AppHandle, Manager};
use tauri_plugin_autostart::{MacosLauncher, ManagerExt};

/// Loads the runtime application configuration for the frontend.
#[tauri::command]
fn get_config() -> Result<config::AppConfig, String> {
    config::ConfigLoader::load()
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

    fn log(app: &tauri::App, level: &str, category: &str, message: &str, details: Option<&str>) {
        let handle = app.handle().clone();
        if let Ok(logger) = Logger::from_app(&handle) {
            let _ = logger.log(level, category, message, details);
        }
    }
}

/// Relaxes the minimum size request on the GTK window and every descendant
/// widget (including the WebKitGTK webview).
///
/// On Linux the webview widget requests a minimum size (~230px) that window-level
/// min-size hints can't override, which stops the frameless window from shrinking
/// to small content like the timer pill. Forcing every widget's size request to
/// 1x1 lets the frontend size the window to its content on every state.
#[cfg(target_os = "linux")]
fn relax_min_window_size(app: &tauri::App) {
    use gtk::prelude::*;
    use tauri::Manager;

    let Some(window) = app.get_webview_window("main") else {
        return;
    };

    if let Err(error) = window.with_webview(|webview| {
        // Only relax WebKitGTK's size request.
        webview.inner().set_size_request(1, 1);
    }) {
        let handle = app.handle().clone();
        if let Ok(logger) = Logger::from_app(&handle) {
            let _ = logger.log(
                "ERROR",
                "window",
                "Failed to access webview while relaxing minimum size.",
                Some(error.to_string()),
            );
        }
    }
}

#[cfg(not(target_os = "linux"))]
fn relax_min_window_size(_app: &tauri::App) {}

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
            relax_min_window_size(app);
            if let (Some(window), Some(icon)) =
                (app.get_webview_window("main"), app.default_window_icon())
            {
                let _ = window.set_icon(icon.clone());
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![get_config, log_message])
        .run(tauri::generate_context!())
        .expect("failed to run touchgrass");
}
