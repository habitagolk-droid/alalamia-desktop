mod app;
mod settings;
mod vault;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            app::app_metadata,
            vault::vault_save,
            vault::vault_load,
            vault::vault_clear,
            settings::settings_read,
            settings::settings_write,
            settings::secure_store_available,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
