//! Codex inputs: narrow hot-path keys and the full file used for diff text.

use serde::Deserialize;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum CodexLayer {
    Fabula,
    Sjuzhet,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CodexCardPosition {
    pub x: f64,
    pub y: f64,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CodexCard {
    pub id: String,
    pub title: String,
    pub body: String,
    #[serde(default)]
    pub layer: Option<CodexLayer>,
    #[serde(default)]
    pub tags: Option<Vec<String>>,
    #[serde(default)]
    pub color: Option<String>,
    #[serde(default)]
    pub position: Option<CodexCardPosition>,
    #[serde(default)]
    pub order: Option<i32>,
    #[serde(default)]
    pub fabula_order: Option<i32>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CodexRelation {
    pub id: String,
    pub source_id: String,
    pub target_id: String,
    #[serde(default)]
    pub label: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CodexFile {
    pub cards: Vec<CodexCard>,
    pub relations: Vec<CodexRelation>,
}

/// Narrow key for document / Fabula / Sjuzhet ordering (hot path).
#[derive(Debug, Clone, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CodexOrderKey {
    pub id: String,
    #[serde(default)]
    pub order: Option<i32>,
    #[serde(default)]
    pub fabula_order: Option<i32>,
    #[serde(default)]
    pub layer: Option<CodexLayer>,
    pub created_at: String,
}

/// Narrow doc for search (hot path).
#[derive(Debug, Clone, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CodexSearchDoc {
    pub id: String,
    pub title: String,
    pub body: String,
    #[serde(default)]
    pub tags: Option<Vec<String>>,
    /// Legacy; empty / whitespace ignored.
    #[serde(default)]
    pub kind: Option<String>,
}
