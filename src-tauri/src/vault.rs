//! Refresh-token storage.
//!
//! The access token never leaves process memory. Only the refresh token is persisted, and
//! only in the OS credential store (Windows Credential Manager). There is deliberately no
//! file, registry-value or webview-storage fallback: when the store is unavailable the
//! session simply does not survive a restart.

// Consumed by the Windows backend only; other targets still assert the same scope in tests.
#[allow(dead_code)]
pub const SERVICE: &str = "shop.alalamia.desktop";
#[allow(dead_code)]
pub const ACCOUNT: &str = "refresh-token";

#[cfg(windows)]
mod backend {
    use super::{ACCOUNT, SERVICE};

    fn entry() -> Result<keyring::Entry, String> {
        keyring::Entry::new(SERVICE, ACCOUNT)
            .map_err(|error| format!("credential_store_unavailable: {error}"))
    }

    pub fn save(secret: &str) -> Result<(), String> {
        entry()?
            .set_password(secret)
            .map_err(|error| format!("credential_store_write_failed: {error}"))
    }

    pub fn load() -> Result<Option<String>, String> {
        match entry()?.get_password() {
            Ok(secret) => Ok(Some(secret)),
            Err(keyring::Error::NoEntry) => Ok(None),
            Err(error) => Err(format!("credential_store_read_failed: {error}")),
        }
    }

    pub fn clear() -> Result<(), String> {
        match entry()?.delete_credential() {
            Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
            Err(error) => Err(format!("credential_store_delete_failed: {error}")),
        }
    }

    /// A missing entry still proves the store is reachable.
    pub fn is_available() -> bool {
        match entry() {
            Ok(entry) => !matches!(
                entry.get_password(),
                Err(keyring::Error::PlatformFailure(_))
            ),
            Err(_) => false,
        }
    }
}

#[cfg(not(windows))]
mod backend {
    pub fn save(_secret: &str) -> Result<(), String> {
        Err("credential_store_unsupported_on_this_platform".to_string())
    }

    pub fn load() -> Result<Option<String>, String> {
        Err("credential_store_unsupported_on_this_platform".to_string())
    }

    pub fn clear() -> Result<(), String> {
        Ok(())
    }

    pub fn is_available() -> bool {
        false
    }
}

#[tauri::command]
pub fn vault_save(secret: String) -> Result<(), String> {
    backend::save(&secret)
}

#[tauri::command]
pub fn vault_load() -> Result<Option<String>, String> {
    backend::load()
}

#[tauri::command]
pub fn vault_clear() -> Result<(), String> {
    backend::clear()
}

/// True only when the platform actually exposes a credential store. The UI uses this to tell
/// the user whether the session will survive a restart; it never blocks sign-in.
pub fn is_available() -> bool {
    backend::is_available()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn credential_entry_is_scoped_to_the_app_identifier() {
        assert_eq!(SERVICE, "shop.alalamia.desktop");
        assert_eq!(ACCOUNT, "refresh-token");
    }

    #[test]
    fn clearing_an_absent_credential_is_idempotent() {
        assert!(backend::clear().is_ok());
        assert!(backend::clear().is_ok());
    }

    #[cfg(not(windows))]
    #[test]
    fn unsupported_platform_fails_closed_instead_of_falling_back() {
        assert!(backend::save("secret").is_err());
        assert!(backend::load().is_err());
        assert!(!is_available());
    }
}
