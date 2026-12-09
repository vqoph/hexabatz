//! JSON helpers for WASM / UniFFI string bridges.

use super::matchers::{
    match_code_inline_prefix, match_italic_star_prefix, match_italic_underscore_prefix,
    match_paired_marker_prefix,
};
use serde::Serialize;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct EmphasisMatchJson {
    raw: String,
    text: String,
    bold: bool,
    italic: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct CodeInlineMatchJson {
    raw: String,
    text: String,
}

fn emphasis_to_json(m: super::matchers::EmphasisMatch) -> String {
    serde_json::to_string(&EmphasisMatchJson {
        raw: m.raw,
        text: m.inner,
        bold: m.bold,
        italic: m.italic,
    })
    .unwrap_or_default()
}

pub fn match_paired_marker_prefix_json(src: &str) -> String {
    match_paired_marker_prefix(src)
        .map(emphasis_to_json)
        .unwrap_or_default()
}

pub fn match_italic_star_prefix_json(src: &str) -> String {
    match_italic_star_prefix(src)
        .map(emphasis_to_json)
        .unwrap_or_default()
}

pub fn match_italic_underscore_prefix_json(src: &str, prev_is_ascii_alnum: bool) -> String {
    match_italic_underscore_prefix(src, prev_is_ascii_alnum)
        .map(emphasis_to_json)
        .unwrap_or_default()
}

pub fn match_code_inline_prefix_json(src: &str) -> String {
    match match_code_inline_prefix(src) {
        Some(m) => serde_json::to_string(&CodeInlineMatchJson {
            raw: m.raw,
            text: m.inner,
        })
        .unwrap_or_default(),
        None => String::new(),
    }
}