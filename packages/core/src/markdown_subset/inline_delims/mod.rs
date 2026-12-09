//! Prefix matchers for editor emphasis delimiters (`*`, `_`).
//!
//! Code / fence matchers live in the same module. Parse order matches
//! [`super::inline_spans::parse_inline_spans`]: paired markers before single-star / underscore.
//!
//! Unit tests live beside each source file (`matchers/tests.rs`, `strip` inline)
//! per the Rust unit-testing rule.

mod json;
mod matchers;
mod strip;

pub use json::{
    match_code_inline_prefix_json, match_italic_star_prefix_json,
    match_italic_underscore_prefix_json, match_paired_marker_prefix_json,
};
pub use matchers::{
    match_code_fence_line, match_code_inline_prefix, match_italic_star_prefix,
    match_italic_underscore_prefix, match_paired_marker_prefix, CodeInlineMatch, EmphasisMatch,
    FenceLineMatch,
};
pub use strip::{
    inline_code_display_utf16_ranges, strip_inline_emphasis_markers, strip_inline_markers,
};