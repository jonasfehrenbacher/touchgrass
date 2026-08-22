mod config;

#[tauri::command]
fn get_config() -> Result<config::AppConfig, String> {
    config::ConfigLoader::load()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![get_config])
        .run(tauri::generate_context!())
        .expect("failed to run touchgrass");
}
