//! Native Tauri entry points and IPC commands for touchgrass.
//!
//! The Rust side owns native integration only. Workday rules and timer
//! calculations remain in TypeScript application modules.

mod config;
mod window;

use tauri::Manager;
use tauri_plugin_autostart::{MacosLauncher, ManagerExt};

use crate::window::WindowIntegration;

/// Loads the runtime application configuration for the frontend.
#[tauri::command]
fn get_config() -> Result<config::AppConfig, String> {
    config::ConfigLoader::load()
}

/// Applies configured native desktop integration once the app has started.
struct DesktopIntegration;

impl DesktopIntegration {
    /// Applies window behavior and autostart from the loaded configuration.
    fn apply(app: &tauri::App) {
        let config = match config::ConfigLoader::load() {
            Ok(config) => config,
            Err(error) => {
                eprintln!("touchgrass: skipping desktop integration; config error: {error}");
                return;
            }
        };

        if let Some(main_window) = app.get_webview_window("main") {
            if let Err(error) = WindowIntegration::apply(&main_window, &config.timer) {
                eprintln!("touchgrass: failed to apply window settings: {error}");
            }
        }

        Self::apply_autostart(app, config.startup.launch_on_boot);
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
            eprintln!("touchgrass: failed to apply autostart setting: {error}");
        }
    }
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
        .setup(|app| {
            DesktopIntegration::apply(app);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![get_config])
        .run(tauri::generate_context!())
        .expect("failed to run touchgrass");
}
