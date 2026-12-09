//! Visible-text find/replace in markdown documents.
//!
//! Search operates on text as the user sees it in the editor (markdown syntax stripped),
//! while match positions are returned as UTF-16 ranges in the source markdown for
//! highlight, scroll, and replace.

mod index;
mod replace;
mod search;

pub use replace::{replace_all_visible_matches, replace_visible_match};
pub use search::{
    find_visible_text, find_visible_text_in_range, find_visible_text_in_range_json,
    find_visible_text_json,
};

use crate::edit_window::Utf16Range;
use serde::{Deserialize, Serialize};

/// Soft cap on find results to keep UI/highlight work bounded on large documents.
/// Must stay aligned with web `MAX_FIND_MATCHES` and iOS `maxFindMatches`.
pub(super) const MAX_FIND_MATCHES: usize = 10_000;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct FindMatch {
    pub segments: Vec<Utf16RangeJson>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub struct Utf16RangeJson {
    pub location: u32,
    pub length: u32,
}

impl From<Utf16Range> for Utf16RangeJson {
    fn from(value: Utf16Range) -> Self {
        Self {
            location: value.location as u32,
            length: value.length as u32,
        }
    }
}

#[cfg(test)]
mod tests;
