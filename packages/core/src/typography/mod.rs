//! Document typography id + locale apply/strip rules.
//! Port of `packages/shared/src/typography/`.

mod rules;

pub use rules::{
    apply_document_typography, resolve_typography_locale, strip_typography_to_wire,
    TypographyLocale,
};

use serde::{Deserialize, Serialize};

pub const DOCUMENT_TYPOGRAPHY_IDS: &[&str] = &[
    "literata",
    "source-serif-4",
    "libre-baskerville",
    "inter",
    "source-sans-3",
    "jetbrains-mono",
];

pub const DEFAULT_DOCUMENT_TYPOGRAPHY: &str = "literata";

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct DocumentTypographyId(pub String);

pub fn is_document_typography_id(value: &str) -> bool {
    DOCUMENT_TYPOGRAPHY_IDS.contains(&value)
}

pub fn resolve_document_typography_id(raw: Option<&str>) -> String {
    match raw {
        Some(v) if is_document_typography_id(v) => v.to_string(),
        _ => DEFAULT_DOCUMENT_TYPOGRAPHY.to_string(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn resolves_known_and_default() {
        assert_eq!(
            resolve_document_typography_id(Some("inter")),
            "inter"
        );
        assert_eq!(
            resolve_document_typography_id(Some("nope")),
            DEFAULT_DOCUMENT_TYPOGRAPHY
        );
    }
}
