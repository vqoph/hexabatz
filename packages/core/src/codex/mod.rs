//! Codex ordering, views, search, and diff text.
//!
//! Stateless JSON in/out (serde camelCase). Hot paths return ordered id lists;
//! cold paths take a full [`CodexFile`] for diff text.

mod diff_text;
mod model;
mod ordering;
mod search;
#[cfg(test)]
mod test_support;
mod views;

use diff_text::codex_file_to_diff_text;
use model::{CodexFile, CodexOrderKey, CodexSearchDoc};
use ordering::document_order_ids;
use search::filter_cards;
use views::codex_views;

fn parse_or_default<'a, T: serde::de::DeserializeOwned + Default>(json: &'a str) -> T {
    serde_json::from_str(json).unwrap_or_default()
}

fn to_json<T: serde::Serialize>(value: &T) -> String {
    serde_json::to_string(value).unwrap_or_else(|_| "null".into())
}

// --- JSON entry points (WASM / UniFFI) ---

pub fn document_order_ids_json(keys_json: &str) -> String {
    let keys: Vec<CodexOrderKey> = parse_or_default(keys_json);
    to_json(&document_order_ids(&keys))
}

pub fn codex_views_json(keys_json: &str) -> String {
    let keys: Vec<CodexOrderKey> = parse_or_default(keys_json);
    to_json(&codex_views(&keys))
}

pub fn filter_cards_json(cards_json: &str, query: &str) -> String {
    let cards: Vec<CodexSearchDoc> = parse_or_default(cards_json);
    to_json(&filter_cards(&cards, query))
}

pub fn codex_file_to_diff_text_json(codex_json: &str) -> String {
    if codex_json.trim().is_empty() || codex_json.trim() == "null" {
        return String::new();
    }
    match serde_json::from_str::<CodexFile>(codex_json) {
        Ok(codex) => codex_file_to_diff_text(&codex),
        Err(_) => String::new(),
    }
}
