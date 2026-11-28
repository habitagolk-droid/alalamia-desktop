pub const APP_NAME: &str = "خدمة العملاء العالمية";
pub const APP_IDENTIFIER: &str = "shop.alalamia.desktop";

#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize)]
pub struct AppMetadata {
    pub name: &'static str,
    pub identifier: &'static str,
    pub version: &'static str,
}

impl AppMetadata {
    pub fn current() -> Self {
        Self {
            name: APP_NAME,
            identifier: APP_IDENTIFIER,
            version: env!("CARGO_PKG_VERSION"),
        }
    }
}

#[tauri::command]
pub fn app_metadata() -> AppMetadata {
    AppMetadata::current()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn metadata_uses_required_identifier() {
        assert_eq!(AppMetadata::current().identifier, "shop.alalamia.desktop");
    }

    #[test]
    fn metadata_exposes_arabic_product_name() {
        assert_eq!(AppMetadata::current().name, "خدمة العملاء العالمية");
    }

    #[test]
    fn metadata_version_matches_crate_version() {
        assert_eq!(AppMetadata::current().version, env!("CARGO_PKG_VERSION"));
    }
}
