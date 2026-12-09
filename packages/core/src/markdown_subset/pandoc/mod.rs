//! Pandoc-like pack wire: emitters + prefix matchers.
//!
//! Canonical contract: `docs/editor/markdown-subset.md` (Pandoc-like pack).
//! Parse order for tildes follows Pandoc: strikethrough (`~~…~~`) before
//! subscript (`~…~`). TipTap / iOS must call these helpers rather than
//! re-implementing delimiter rules in app code.

mod emit;
mod json;
mod match_;
mod types;

pub use emit::{
    emit_citation, emit_math_block, emit_math_inline, emit_smallcaps, emit_strikethrough,
    emit_subscript, emit_superscript, emit_underline_span,
};
pub use json::{
    match_citation_prefix_json, match_math_block_prefix_json, match_math_inline_prefix_json,
    match_smallcaps_prefix_json, match_strikethrough_prefix_json, match_subscript_prefix_json,
    match_superscript_prefix_json, match_underline_span_prefix_json,
};
pub use match_::{
    match_citation_prefix, match_math_block_prefix, match_math_inline_prefix,
    match_smallcaps_prefix, match_strikethrough_prefix, match_subscript_prefix,
    match_superscript_prefix, match_underline_span_prefix, pandoc_inline_start,
};
pub use types::{PandocCitationMatch, PandocDelimitedMatch};
