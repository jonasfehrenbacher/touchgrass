//! Native Tauri entry points and IPC commands for touchgrass.
//!
//! The Rust side owns native integration only. Workday rules and timer
//! calculations remain in TypeScript application modules.

mod config;

/// Loads the runtime application configuration for the frontend.
#[tauri::command]
fn get_config() -> Result<config::AppConfig, String> {
    config::ConfigLoader::load()
}

/// Starts the Tauri application.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![get_config])
        .run(tauri::generate_context!())
        .expect("failed to run touchgrass");
}
