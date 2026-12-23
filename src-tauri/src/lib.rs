//! Native Tauri entry points and IPC commands for touchgrass.
//!
//! The Rust side owns native integration only. Workday rules and timer
//! calculations remain in TypeScript application modules.

mod config;
mod logger;
#[cfg(any(target_os = "linux", target_os = "windows"))]
mod tray;
mod updates;

use logger::Logger;
use std::{collections::BTreeMap, fs, path::Path, sync::Mutex};
use tauri::{
    ipc::Response, AppHandle, Emitter, Manager, State, WebviewUrl, WebviewWindow,
    WebviewWindowBuilder,
};
use tauri_plugin_autostart::{MacosLauncher, ManagerExt};
use tauri_plugin_dialog::DialogExt;

const SETTINGS_WINDOW_LABEL: &str = "settings";

/// Keeps file access tied to the configuration currently applied by the app.
#[derive(Default)]
struct ConfiguredSound(Mutex<Option<String>>);

impl ConfiguredSound {
    fn apply(&self, config: &config::AppConfig) {
        *self.0.lock().unwrap() = config.system.end_of_day.sound_file.clone();
    }
}

/// Loads the runtime application configuration for the frontend.
#[tauri::command]
fn get_config(sound: State<'_, ConfiguredSound>) -> Result<config::AppConfig, String> {
    let config = config::ConfigLoader::load()?;
    sound.apply(&config);
    Ok(config)
}

#[tauri::command]
async fn open_settings(app: AppHandle, window: WebviewWindow, title: String) -> Result<(), String> {
    if let Some(settings) = app.get_webview_window(SETTINGS_WINDOW_LABEL) {
        return settings
            .unminimize()
            .and_then(|_| settings.set_focus())
            .map_err(|error| error.to_string());
    }

    WebviewWindowBuilder::new(
        &app,
        SETTINGS_WINDOW_LABEL,
        WebviewUrl::App("index.html?touchgrass_window=settings".into()),
    )
    .title(title)
    .inner_size(820.0, 620.0)
    .min_inner_size(420.0, 440.0)
    .center()
    .parent(&window)
    .and_then(WebviewWindowBuilder::build)
    .map(|_| ())
    .map_err(|error| error.to_string())
}

#[tauri::command]
fn get_settings() -> Result<config::SettingsConfig, String> {
    config::ConfigLoader::load_settings()
}

#[tauri::command]
async fn pick_sound_file(
    window: WebviewWindow,
    title: String,
    filter: String,
) -> Result<Option<String>, String> {
    if window.label() != SETTINGS_WINDOW_LABEL {
        return Err("The sound picker is only available from the settings window.".into());
    }

    let file = window
        .app_handle()
        .dialog()
        .file()
        .set_parent(&window)
        .set_title(title)
        .add_filter(filter, &["wav", "mp3", "ogg", "m4a", "aac", "flac", "opus"])
        .blocking_pick_file();

    file.map(|file| {
        file.into_path()
            .map_err(|error| error.to_string())?
            .into_os_string()
            .into_string()
            .map_err(|_| "The sound file path must be valid Unicode.".into())
    })
    .transpose()
}

#[tauri::command]
fn save_settings(
    app: AppHandle,
    window: WebviewWindow,
    sound: State<'_, ConfiguredSound>,
    source: String,
    changes: BTreeMap<String, config::SettingValue>,
) -> Result<config::SettingsConfig, String> {
    if window.label() != SETTINGS_WINDOW_LABEL {
        return Err("Settings can only be saved from the settings window.".into());
    }

    let update_autostart = changes.contains_key("system.autostart.enabled");
    let settings = config::ConfigLoader::save_settings(&source, changes)?;
    sound.apply(&settings.config);
    if update_autostart {
        DesktopIntegration::apply_autostart(&app, settings.config.system.autostart.enabled);
    }
    if let Err(error) = app.emit_to("main", "touchgrass-settings-saved", &settings.config) {
        DesktopIntegration::log(
            &app,
            "ERROR",
            "config",
            "Failed to apply saved settings in the main window.",
            Some(&error.to_string()),
        );
    }
    Ok(settings)
}

#[tauri::command]
async fn read_configured_sound(
    window: WebviewWindow,
    sound: State<'_, ConfiguredSound>,
) -> Result<Response, String> {
    if window.label() != "main" {
        return Err("The configured sound is only available to the main window.".into());
    }

    let path = sound
        .0
        .lock()
        .unwrap()
        .clone()
        .filter(|path| !path.is_empty())
        .ok_or("No custom end-of-day sound is configured.")?;
    let path = Path::new(&path);
    if !path.is_file() {
        return Err("The configured sound file is unavailable.".into());
    }

    fs::read(path)
        .map(Response::new)
        .map_err(|error| format!("Failed to read the configured sound file: {error}"))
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
                    app.handle(),
                    "ERROR",
                    "config",
                    "Skipping desktop integration; config load failed.",
                    Some(&error),
                );
                return;
            }
        };

        Self::apply_autostart(app.handle(), config.system.autostart.enabled);
    }

    /// Enables or disables OS autostart to match the configured preference.
    fn apply_autostart(app: &AppHandle, launch_on_boot: bool) {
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

    fn log(app: &AppHandle, level: &str, category: &str, message: &str, details: Option<&str>) {
        if let Ok(logger) = Logger::from_app(app) {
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

/// Removes the grass overlay's pointer input region before it covers the monitor.
#[tauri::command]
fn make_grass_window_click_through(app: AppHandle, label: String) -> Result<(), String> {
    if !label.starts_with("touchgrass-grass-") {
        return Err("Only grass border windows can use this command.".into());
    }

    let window = app
        .get_webview_window(&label)
        .ok_or_else(|| format!("Grass border window {label} does not exist."))?;

    #[cfg(target_os = "linux")]
    {
        use gtk::prelude::*;

        let gtk_window = window.gtk_window().map_err(|error| error.to_string())?;
        if !gtk_window.display().supports_input_shapes() {
            return Err("The display does not support input regions.".into());
        }

        // Tao's Linux cursor-ignore region still accepts input in one pixel.
        gtk_window.input_shape_combine_region(Some(&gtk::cairo::Region::create()));
        Ok(())
    }

    #[cfg(not(target_os = "linux"))]
    window
        .set_ignore_cursor_events(true)
        .map_err(|error| error.to_string())
}

/// Starts the Tauri application.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default();
    #[cfg(any(target_os = "linux", target_os = "windows"))]
    let builder = builder
        .manage(tray::SystemTray::default())
        .on_menu_event(tray::handle_menu_event);

    builder
        .manage(ConfiguredSound::default())
        .manage(updates::UpdateStatus::default())
        .plugin(tauri_plugin_autostart::init(
            MacosLauncher::LaunchAgent,
            None,
        ))
        .plugin(tauri_plugin_dialog::init())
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
            #[cfg(any(target_os = "linux", target_os = "windows"))]
            if let Err(error) = updates::setup(app) {
                DesktopIntegration::log(
                    app.handle(),
                    "ERROR",
                    "updates",
                    "Failed to initialize the application updater.",
                    Some(&error.to_string()),
                );
            }
            if let Some(window) = app.get_webview_window("main") {
                let handle = app.handle().clone();
                window.on_window_event(move |event| {
                    if matches!(event, tauri::WindowEvent::Destroyed) {
                        #[cfg(any(target_os = "linux", target_os = "windows"))]
                        handle.state::<tray::SystemTray>().remove(&handle);
                        if let Some(settings) = handle.get_webview_window(SETTINGS_WINDOW_LABEL) {
                            let _ = settings.destroy();
                        }
                    }
                });
            }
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
            open_settings,
            get_settings,
            pick_sound_file,
            save_settings,
            read_configured_sound,
            open_config_file,
            open_log_file,
            log_message,
            relax_current_window_min_size,
            make_grass_window_click_through,
            #[cfg(any(target_os = "linux", target_os = "windows"))]
            tray::sync_tray,
            #[cfg(any(target_os = "linux", target_os = "windows"))]
            tray::show_tray_window,
            updates::get_update_info,
            updates::check_for_update,
            updates::install_update,
        ])
        .run(tauri::generate_context!())
        .expect("failed to run touchgrass");
}
