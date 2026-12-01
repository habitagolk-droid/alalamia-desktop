//! Non-secret application settings.
//!
//! Only connection metadata lives here (API base URL, timeout, locale, onboarding flag,
//! active store). Session material never does: the refresh token stays in the OS credential
//! store and the access token stays in process memory.

use std::fs;
use std::path::{Path, PathBuf};

use tauri::{AppHandle, Manager};

/// Refuse anything larger than this: the file only ever holds a handful of short fields, so a
/// large payload means the caller is confused or hostile.
const MAX_BYTES: usize = 16 * 1024;

pub const FILE_NAME: &str = "settings.json";

pub fn settings_path(config_dir: &Path) -> PathBuf {
    config_dir.join(FILE_NAME)
}

/// Validates the document before it is written: it must be a JSON object, and the only key that
/// can carry anything sensitive is rejected outright.
pub fn validate(document: &str) -> Result<(), String> {
    if document.len() > MAX_BYTES {
        return Err("settings_payload_too_large".to_string());
    }
    let parsed: serde_json::Value =
        serde_json::from_str(document).map_err(|_| "settings_not_valid_json".to_string())?;
    let object = parsed
        .as_object()
        .ok_or_else(|| "settings_must_be_object".to_string())?;
    for forbidden in [
        "refreshToken",
        "refresh_token",
        "accessToken",
        "access_token",
        "password",
    ] {
        if object.contains_key(forbidden) {
            return Err("settings_must_not_contain_credentials".to_string());
        }
    }
    Ok(())
}

fn write_atomic(path: &Path, document: &str) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|error| format!("settings_dir_failed: {error}"))?;
    }
    let temporary = path.with_extension("json.tmp");
    fs::write(&temporary, document).map_err(|error| format!("settings_write_failed: {error}"))?;
    fs::rename(&temporary, path).map_err(|error| format!("settings_rename_failed: {error}"))
}

pub fn read_from(path: &Path) -> Result<Option<String>, String> {
    match fs::read_to_string(path) {
        Ok(document) => Ok(Some(document)),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(None),
        Err(error) => Err(format!("settings_read_failed: {error}")),
    }
}

pub fn write_to(path: &Path, document: &str) -> Result<(), String> {
    validate(document)?;
    write_atomic(path, document)
}

fn resolve(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_config_dir()
        .map_err(|error| format!("settings_dir_unavailable: {error}"))?;
    Ok(settings_path(&dir))
}

#[tauri::command]
pub fn settings_read(app: AppHandle) -> Result<Option<String>, String> {
    read_from(&resolve(&app)?)
}

#[tauri::command]
pub fn settings_write(app: AppHandle, document: String) -> Result<(), String> {
    write_to(&resolve(&app)?, &document)
}

/// Reports whether the OS credential store can hold the refresh token. The Windows backend is
/// always probed for real; other targets answer `false` and the UI states it plainly instead of
/// pretending the session will survive a restart.
#[tauri::command]
pub fn secure_store_available() -> bool {
    crate::vault::is_available()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn settings_path_lives_in_the_app_config_dir() {
        let path = settings_path(Path::new("/tmp/alalamia"));
        assert_eq!(path, PathBuf::from("/tmp/alalamia/settings.json"));
    }

    #[test]
    fn rejects_credentials_in_the_document() {
        let error = validate(r#"{"apiBaseUrl":"https://a.example","refreshToken":"secret"}"#)
            .expect_err("credentials must be rejected");
        assert_eq!(error, "settings_must_not_contain_credentials");
    }

    #[test]
    fn rejects_non_object_documents() {
        assert_eq!(validate("[]").unwrap_err(), "settings_must_be_object");
        assert_eq!(validate("nope").unwrap_err(), "settings_not_valid_json");
    }

    #[test]
    fn rejects_oversized_documents() {
        let huge = format!(r#"{{"pad":"{}"}}"#, "x".repeat(MAX_BYTES));
        assert_eq!(validate(&huge).unwrap_err(), "settings_payload_too_large");
    }

    #[test]
    fn round_trips_a_valid_document() {
        let dir = std::env::temp_dir().join(format!("alalamia-settings-{}", std::process::id()));
        let path = settings_path(&dir);
        let document = r#"{"apiBaseUrl":"https://api.example/api","locale":"ar"}"#;
        write_to(&path, document).expect("write");
        assert_eq!(read_from(&path).expect("read").as_deref(), Some(document));
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn missing_file_reads_as_none() {
        let path = PathBuf::from("/tmp/alalamia-does-not-exist/settings.json");
        assert_eq!(read_from(&path).expect("missing is fine"), None);
    }
}
