//! Match result types for the Pandoc-like pack wire.

use serde::Serialize;

/// Delimited inline match (`raw` includes delimiters; `text` is the inner body).
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct PandocDelimitedMatch {
    pub raw: String,
    pub text: String,
}

/// Citation match: `[@key]` or `[@key, locator]`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct PandocCitationMatch {
    pub raw: String,
    pub key: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub locator: Option<String>,
}
