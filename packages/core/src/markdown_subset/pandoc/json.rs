//! JSON helpers for WASM / UniFFI string bridges.

use super::match_::{
    match_citation_prefix, match_math_block_prefix, match_math_inline_prefix,
    match_smallcaps_prefix, match_strikethrough_prefix, match_subscript_prefix,
    match_superscript_prefix, match_underline_span_prefix,
};
use super::types::PandocDelimitedMatch;

pub fn match_strikethrough_prefix_json(src: &str) -> String {
    match_to_json(match_strikethrough_prefix(src))
}

pub fn match_subscript_prefix_json(src: &str) -> String {
    match_to_json(match_subscript_prefix(src))
}

pub fn match_superscript_prefix_json(src: &str) -> String {
    match_to_json(match_superscript_prefix(src))
}

pub fn match_smallcaps_prefix_json(src: &str) -> String {
    match_to_json(match_smallcaps_prefix(src))
}

pub fn match_underline_span_prefix_json(src: &str) -> String {
    match_to_json(match_underline_span_prefix(src))
}

pub fn match_math_inline_prefix_json(src: &str) -> String {
    match_to_json(match_math_inline_prefix(src))
}

pub fn match_math_block_prefix_json(src: &str) -> String {
    match_to_json(match_math_block_prefix(src))
}

pub fn match_citation_prefix_json(src: &str) -> String {
    match match_citation_prefix(src) {
        Some(m) => serde_json::to_string(&m).unwrap_or_default(),
        None => String::new(),
    }
}

fn match_to_json(m: Option<PandocDelimitedMatch>) -> String {
    match m {
        Some(m) => serde_json::to_string(&m).unwrap_or_default(),
        None => String::new(),
    }
}

