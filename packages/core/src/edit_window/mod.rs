//! Sliding edit-window over long markdown documents.
//! Port of `packages/shared/src/document/edit-window/`.

mod policy;
mod segment_index;
mod utf16;
mod window;

pub use policy::{
    can_shift_edit_window, should_use_edit_window, ACTIVATION_THRESHOLD_UTF16,
    EDGE_TRIGGER_PX, FALLBACK_CHUNK_UTF16, MINIMUM_LOADER_DISPLAY_MS,
    SOFT_WINDOW_CAP_UTF16, TYPING_QUIET_PERIOD_MS,
};
pub use segment_index::{split_on_paragraph_boundaries, DocumentSegmentIndex};

/// Segment ranges as JSON `[{location,length},…]` for WASM / UniFFI facades.
pub fn segment_ranges_json(markdown: &str) -> String {
    let index = DocumentSegmentIndex::build(markdown);
    let ranges: Vec<serde_json::Value> = index
        .ranges()
        .iter()
        .map(|r| {
            serde_json::json!({
                "location": r.location,
                "length": r.length,
            })
        })
        .collect();
    serde_json::to_string(&ranges).unwrap_or_else(|_| "[]".into())
}
pub use utf16::{
    byte_offset_for_utf16, line_number_at_utf16_offset, slice_utf16, utf16_len,
    utf16_offset_of_global_line, Utf16Range,
};
pub use window::DocumentEditWindow;
