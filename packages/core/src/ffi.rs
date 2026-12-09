//! UniFFI surface for iOS / Android.
//! Enable with `--features uniffi`. Generated bindings via `scripts/generate-uniffi-*.sh`.

use std::sync::{Arc, Mutex};

use crate::canonical_markdown::{
    chapter_marker, escape_chapter_marker_title, insert_note_link, link_markdown,
    normalize_canonical_markdown,
};
use crate::chapter_marker::{
    can_move_chapter_marker, chapter_title_from_line, is_chapter_marker_line,
    move_chapter_marker_line, move_chapter_marker_line_by_steps, rewrite_chapter_marker_title,
    rewrite_chapter_marker_title_at_line, ChapterMoveDirection,
};
use crate::codex::{
    codex_file_to_diff_text_json, codex_views_json, document_order_ids_json, filter_cards_json,
};
use crate::document_diff::{
    collapse_unchanged_lines_json, diff_lines_json, summarize_diff_json, DEFAULT_DIFF_CONTEXT,
};
use crate::document_find::{
    find_visible_text_in_range_json, find_visible_text_json, replace_all_visible_matches,
    replace_visible_match,
};
use crate::document_type::{
    can_document_have_blockquotes_str, can_document_have_chapters_str, can_document_have_codex_str,
    can_document_have_headings_str, can_document_have_links_str, can_document_have_notes_str,
    can_document_have_pages_view_str, DocumentType,
};
use crate::edit_window::{
    can_shift_edit_window, segment_ranges_json, should_use_edit_window, utf16_len,
    DocumentEditWindow, DocumentSegmentIndex,
};
use crate::markdown_subset::{
    canonicalize_dialogue_prefix, classify_markdown_line_json, emit_citation, emit_math_block,
    emit_math_inline, emit_smallcaps, emit_strikethrough, emit_subscript, emit_superscript,
    emit_underline_span, is_dialogue_line, match_citation_prefix_json,
    match_math_block_prefix_json, match_math_inline_prefix_json, match_smallcaps_prefix_json,
    match_strikethrough_prefix_json, match_subscript_prefix_json, match_superscript_prefix_json,
    match_code_inline_prefix_json, match_italic_star_prefix_json,
    match_italic_underscore_prefix_json, match_paired_marker_prefix_json,
    match_underline_span_prefix_json, pandoc_inline_start, parse_inline_spans_json,
    split_dialogue_turns, strip_blockquote_prefix, strip_dialogue_prefix, strip_heading_prefix,
    strip_list_bullet_prefix, strip_list_ordered_prefix,
};
use crate::notes::{
    normalize_note_link_labels, renumber_note_links_json, resolve_document_notes_json,
};
use crate::notes::{parse_document_chapters, parse_note_links};
use crate::outline::parse_document_outline;
use crate::page_layout::{
    measure_markdown_page_boxes_json, paginate_document_json, resolve_document_page_layout_json,
    resolve_page_geometry_json, resolve_page_preview_geometry_json,
    resolve_page_preview_scale_json, resolve_page_typography_json,
};
use crate::plain_preview::to_plain_preview;
use crate::typography::{
    apply_document_typography, resolve_document_typography_id, resolve_typography_locale,
    strip_typography_to_wire, TypographyLocale,
};

/// Absolute UTF-16 range (`location` + `length`), matching JS/Swift `NSRange` shape.
#[derive(uniffi::Record, Debug, Clone, PartialEq, Eq)]
pub struct FfiUtf16Range {
    pub location: u32,
    pub length: u32,
}

/// Inclusive segment index bounds for the mounted 3-slot window.
#[derive(uniffi::Record, Debug, Clone, PartialEq, Eq)]
pub struct FfiSegmentRange {
    pub lower: u32,
    pub upper: u32,
}

/// Whether the document should use the sliding edit window.
#[uniffi::export]
pub fn ffi_should_use_edit_window(content_utf16_count: u32) -> bool {
    should_use_edit_window(content_utf16_count as usize)
}

/// Whether a voluntary window shift is allowed (no mid-keystroke remount).
#[uniffi::export]
pub fn ffi_can_shift_edit_window(
    is_focused: bool,
    milliseconds_since_last_edit: Option<u64>,
) -> bool {
    can_shift_edit_window(is_focused, milliseconds_since_last_edit)
}

/// UTF-16 length of a string (JS / Swift convention).
#[uniffi::export]
pub fn ffi_utf16_len(text: String) -> u32 {
    utf16_len(&text) as u32
}

/// Segment count for a markdown body (chapter / paragraph partition).
#[uniffi::export]
pub fn ffi_segment_count(markdown: String) -> u32 {
    DocumentSegmentIndex::build(&markdown).count() as u32
}

/// Segment ranges as JSON `[{location,length},…]`.
#[uniffi::export]
pub fn ffi_segment_ranges_json(markdown: String) -> String {
    segment_ranges_json(&markdown)
}

/// Outline headings as JSON (`DocumentOutline` shape).
#[uniffi::export]
pub fn ffi_parse_outline_json(markdown: String) -> String {
    let outline = parse_document_outline(&markdown);
    serde_json::to_string(&outline).unwrap_or_else(|_| "{\"headings\":[]}".into())
}

/// Create an edit window when policy says so; returns mounted markdown or empty.
#[uniffi::export]
pub fn ffi_edit_window_mounted(
    full_content: String,
    preferred_absolute_offset: u32,
) -> Option<String> {
    DocumentEditWindow::make(&full_content, preferred_absolute_offset as usize)
        .map(|w| w.mounted_markdown().to_string())
}

/// Paginate pre-measured boxes from JSON.
#[uniffi::export]
pub fn ffi_paginate_json(input_json: String) -> String {
    paginate_document_json(&input_json)
}

/// Measure markdown → boxes/lines using injected font-advance metrics JSON.
///
/// `layout_json`: page layout. `metrics_json`: FontAdvanceMetrics camelCase JSON.
#[uniffi::export]
pub fn ffi_measure_markdown_page_boxes_json(
    markdown: String,
    layout_json: String,
    metrics_json: String,
) -> String {
    measure_markdown_page_boxes_json(&markdown, &layout_json, &metrics_json)
}

/// Plain preview. Pass `keep_newlines = null` / `false` for collapsed whitespace (default).
#[uniffi::export]
pub fn ffi_to_plain_preview(markdown: String, keep_newlines: Option<bool>) -> String {
    to_plain_preview(&markdown, keep_newlines.unwrap_or(false))
}

/// Default context lines kept around change hunks (`DEFAULT_DIFF_CONTEXT`).
#[uniffi::export]
pub fn ffi_default_diff_context() -> u32 {
    DEFAULT_DIFF_CONTEXT as u32
}

/// Line diff (LCS) as JSON `DiffLine[]` (camelCase; matches web history viewer).
#[uniffi::export]
pub fn ffi_diff_lines_json(before: String, after: String) -> String {
    diff_lines_json(&before, &after)
}

/// Summarize a `DiffLine[]` JSON payload → `{ additions, deletions }`.
#[uniffi::export]
pub fn ffi_summarize_diff_json(lines_json: String) -> String {
    summarize_diff_json(&lines_json)
}

/// Collapse long equal runs in a `DiffLine[]` JSON payload.
///
/// `context` defaults to [`DEFAULT_DIFF_CONTEXT`] when `null`.
#[uniffi::export]
pub fn ffi_collapse_unchanged_lines_json(lines_json: String, context: Option<u32>) -> String {
    collapse_unchanged_lines_json(&lines_json, context.map(|c| c as usize))
}

#[uniffi::export]
pub fn ffi_find_visible_text_json(markdown: String, query: String, case_sensitive: bool) -> String {
    find_visible_text_json(&markdown, &query, case_sensitive)
}

/// Find in a UTF-16 subrange; match locations are absolute in `markdown`.
#[uniffi::export]
pub fn ffi_find_visible_text_in_range_json(
    markdown: String,
    query: String,
    case_sensitive: bool,
    range_location: u32,
    range_length: u32,
) -> String {
    find_visible_text_in_range_json(
        &markdown,
        &query,
        case_sensitive,
        range_location as usize,
        range_length as usize,
    )
}

#[uniffi::export]
pub fn ffi_replace_visible_match(
    markdown: String,
    match_index: u32,
    query: String,
    replacement: String,
    case_sensitive: bool,
) -> String {
    replace_visible_match(
        &markdown,
        match_index as usize,
        &query,
        &replacement,
        case_sensitive,
    )
}

#[uniffi::export]
pub fn ffi_replace_all_visible_matches(
    markdown: String,
    query: String,
    replacement: String,
    case_sensitive: bool,
) -> String {
    replace_all_visible_matches(&markdown, &query, &replacement, case_sensitive)
}

#[uniffi::export]
pub fn ffi_normalize_canonical_markdown(markdown: String) -> String {
    normalize_canonical_markdown(&markdown)
}

#[uniffi::export]
pub fn ffi_escape_chapter_marker_title(title: String) -> String {
    escape_chapter_marker_title(&title)
}

#[uniffi::export]
pub fn ffi_chapter_marker(title: String) -> String {
    chapter_marker(&title)
}

#[uniffi::export]
pub fn ffi_insert_note_link(id: String, display_number: u32) -> String {
    insert_note_link(&id, display_number)
}

#[uniffi::export]
pub fn ffi_link_markdown(label: String, url: String) -> String {
    link_markdown(&label, &url)
}

#[uniffi::export]
pub fn ffi_emit_strikethrough(text: String) -> String {
    emit_strikethrough(&text)
}

#[uniffi::export]
pub fn ffi_emit_subscript(text: String) -> String {
    emit_subscript(&text)
}

#[uniffi::export]
pub fn ffi_emit_superscript(text: String) -> String {
    emit_superscript(&text)
}

#[uniffi::export]
pub fn ffi_emit_smallcaps(text: String) -> String {
    emit_smallcaps(&text)
}

#[uniffi::export]
pub fn ffi_emit_underline_span(text: String) -> String {
    emit_underline_span(&text)
}

#[uniffi::export]
pub fn ffi_emit_math_inline(latex: String) -> String {
    emit_math_inline(&latex)
}

#[uniffi::export]
pub fn ffi_emit_math_block(latex: String) -> String {
    emit_math_block(&latex)
}

#[uniffi::export]
pub fn ffi_emit_citation(key: String, locator: Option<String>) -> String {
    emit_citation(&key, locator.as_deref())
}

#[uniffi::export]
pub fn ffi_match_strikethrough_prefix_json(src: String) -> String {
    match_strikethrough_prefix_json(&src)
}

#[uniffi::export]
pub fn ffi_match_subscript_prefix_json(src: String) -> String {
    match_subscript_prefix_json(&src)
}

#[uniffi::export]
pub fn ffi_match_superscript_prefix_json(src: String) -> String {
    match_superscript_prefix_json(&src)
}

#[uniffi::export]
pub fn ffi_match_smallcaps_prefix_json(src: String) -> String {
    match_smallcaps_prefix_json(&src)
}

#[uniffi::export]
pub fn ffi_match_underline_span_prefix_json(src: String) -> String {
    match_underline_span_prefix_json(&src)
}

#[uniffi::export]
pub fn ffi_match_math_inline_prefix_json(src: String) -> String {
    match_math_inline_prefix_json(&src)
}

#[uniffi::export]
pub fn ffi_match_math_block_prefix_json(src: String) -> String {
    match_math_block_prefix_json(&src)
}

#[uniffi::export]
pub fn ffi_match_citation_prefix_json(src: String) -> String {
    match_citation_prefix_json(&src)
}

#[uniffi::export]
pub fn ffi_match_paired_marker_prefix_json(src: String) -> String {
    match_paired_marker_prefix_json(&src)
}

#[uniffi::export]
pub fn ffi_match_italic_star_prefix_json(src: String) -> String {
    match_italic_star_prefix_json(&src)
}

#[uniffi::export]
pub fn ffi_match_italic_underscore_prefix_json(src: String, prev_is_ascii_alnum: bool) -> String {
    match_italic_underscore_prefix_json(&src, prev_is_ascii_alnum)
}

#[uniffi::export]
pub fn ffi_match_code_inline_prefix_json(src: String) -> String {
    match_code_inline_prefix_json(&src)
}

#[uniffi::export]
pub fn ffi_pandoc_inline_start(src: String, kind: String) -> i32 {
    pandoc_inline_start(&src, &kind)
}

#[uniffi::export]
pub fn ffi_is_dialogue_line(line: String) -> bool {
    is_dialogue_line(&line)
}

#[uniffi::export]
pub fn ffi_canonicalize_dialogue_prefix(text: String) -> String {
    canonicalize_dialogue_prefix(&text)
}

#[uniffi::export]
pub fn ffi_strip_dialogue_prefix(text: String) -> String {
    strip_dialogue_prefix(&text)
}

#[uniffi::export]
pub fn ffi_split_dialogue_turns(line: String) -> Vec<String> {
    split_dialogue_turns(&line)
}

#[uniffi::export]
pub fn ffi_parse_inline_spans_json(markdown: String) -> String {
    parse_inline_spans_json(&markdown)
}

#[uniffi::export]
pub fn ffi_classify_markdown_line_json(line: String) -> String {
    classify_markdown_line_json(&line)
}

#[uniffi::export]
pub fn ffi_strip_heading_prefix(line: String) -> String {
    strip_heading_prefix(&line)
}

#[uniffi::export]
pub fn ffi_strip_list_bullet_prefix(line: String) -> String {
    strip_list_bullet_prefix(&line)
}

#[uniffi::export]
pub fn ffi_strip_list_ordered_prefix(line: String) -> String {
    strip_list_ordered_prefix(&line)
}

#[uniffi::export]
pub fn ffi_strip_blockquote_prefix(line: String) -> String {
    strip_blockquote_prefix(&line)
}

#[uniffi::export]
pub fn ffi_is_chapter_marker_line(line: String) -> bool {
    is_chapter_marker_line(&line)
}

#[uniffi::export]
pub fn ffi_chapter_title_from_line(line: String) -> Option<String> {
    chapter_title_from_line(&line)
}

#[uniffi::export]
pub fn ffi_rewrite_chapter_marker_title(line: String, title: String) -> String {
    rewrite_chapter_marker_title(&line, &title)
}

#[uniffi::export]
pub fn ffi_rewrite_chapter_marker_title_at_line(
    markdown: String,
    line_index_1_based: u32,
    title: String,
) -> String {
    rewrite_chapter_marker_title_at_line(&markdown, line_index_1_based as usize, &title)
}

#[uniffi::export]
pub fn ffi_can_move_chapter_marker(markdown: String, line: u32, direction: String) -> bool {
    let Some(dir) = ChapterMoveDirection::parse(&direction) else {
        return false;
    };
    can_move_chapter_marker(&markdown, line as usize, dir)
}

#[uniffi::export]
pub fn ffi_move_chapter_marker_line(markdown: String, line: u32, direction: String) -> String {
    let Some(dir) = ChapterMoveDirection::parse(&direction) else {
        return markdown;
    };
    move_chapter_marker_line(&markdown, line as usize, dir)
}

#[uniffi::export]
pub fn ffi_move_chapter_marker_line_by_steps(markdown: String, line: u32, steps: i32) -> String {
    move_chapter_marker_line_by_steps(&markdown, line as usize, steps)
}

#[uniffi::export]
pub fn ffi_parse_note_links_json(markdown: String) -> String {
    serde_json::to_string(&parse_note_links(&markdown)).unwrap_or_else(|_| "[]".into())
}

#[uniffi::export]
pub fn ffi_parse_document_chapters_json(markdown: String) -> String {
    serde_json::to_string(&parse_document_chapters(&markdown)).unwrap_or_else(|_| "[]".into())
}

#[uniffi::export]
pub fn ffi_resolve_document_notes_json(markdown: String, records_json: String) -> String {
    resolve_document_notes_json(&markdown, &records_json)
}

#[uniffi::export]
pub fn ffi_renumber_note_links_json(markdown: String, records_json: String) -> String {
    renumber_note_links_json(&markdown, &records_json)
}

#[uniffi::export]
pub fn ffi_normalize_note_link_labels(markdown: String) -> String {
    normalize_note_link_labels(&markdown)
}

#[uniffi::export]
pub fn ffi_resolve_document_typography_id(raw: Option<String>) -> String {
    resolve_document_typography_id(raw.as_deref())
}

#[uniffi::export]
pub fn ffi_resolve_typography_locale(language: Option<String>) -> String {
    match resolve_typography_locale(language.as_deref()) {
        TypographyLocale::Fr => "fr".into(),
        TypographyLocale::En => "en".into(),
    }
}

#[uniffi::export]
pub fn ffi_apply_document_typography(text: String, locale: Option<String>) -> String {
    let loc = resolve_typography_locale(locale.as_deref());
    apply_document_typography(&text, loc)
}

#[uniffi::export]
pub fn ffi_strip_typography_to_wire(text: String) -> String {
    strip_typography_to_wire(&text)
}

#[uniffi::export]
pub fn ffi_resolve_document_page_layout_json(raw_json: String) -> String {
    resolve_document_page_layout_json(&raw_json)
}

#[uniffi::export]
pub fn ffi_resolve_page_geometry_json(layout_json: String) -> String {
    resolve_page_geometry_json(&layout_json)
}

#[uniffi::export]
pub fn ffi_resolve_page_typography_json(layout_json: String) -> String {
    resolve_page_typography_json(&layout_json)
}

#[uniffi::export]
pub fn ffi_resolve_page_preview_scale(layout_json: String, available_width_px: Option<f64>) -> f64 {
    resolve_page_preview_scale_json(&layout_json, available_width_px)
}

#[uniffi::export]
pub fn ffi_resolve_page_preview_geometry_json(
    layout_json: String,
    available_width_px: Option<f64>,
) -> String {
    resolve_page_preview_geometry_json(&layout_json, available_width_px)
}

/// Parse wire `"plain" | "publication" | "poem"`; returns `null` when unknown.
#[uniffi::export]
pub fn ffi_parse_document_type(wire: String) -> Option<String> {
    DocumentType::parse(&wire).map(|t| t.as_str().to_string())
}

#[uniffi::export]
pub fn ffi_can_document_have_chapters(document_type: String) -> bool {
    can_document_have_chapters_str(&document_type)
}

#[uniffi::export]
pub fn ffi_can_document_have_notes(document_type: String) -> bool {
    can_document_have_notes_str(&document_type)
}

#[uniffi::export]
pub fn ffi_can_document_have_codex(document_type: String) -> bool {
    can_document_have_codex_str(&document_type)
}

#[uniffi::export]
pub fn ffi_can_document_have_headings(document_type: String) -> bool {
    can_document_have_headings_str(&document_type)
}

#[uniffi::export]
pub fn ffi_can_document_have_links(document_type: String) -> bool {
    can_document_have_links_str(&document_type)
}

#[uniffi::export]
pub fn ffi_can_document_have_blockquotes(document_type: String) -> bool {
    can_document_have_blockquotes_str(&document_type)
}

#[uniffi::export]
pub fn ffi_can_document_have_pages_view(document_type: String) -> bool {
    can_document_have_pages_view_str(&document_type)
}

// --- Codex (stateless JSON helpers; see `crate::codex`) ---

#[uniffi::export]
pub fn ffi_codex_document_order_ids_json(keys_json: String) -> String {
    document_order_ids_json(&keys_json)
}

#[uniffi::export]
pub fn ffi_codex_views_json(keys_json: String) -> String {
    codex_views_json(&keys_json)
}

#[uniffi::export]
pub fn ffi_codex_filter_cards_json(cards_json: String, query: String) -> String {
    filter_cards_json(&cards_json, &query)
}

#[uniffi::export]
pub fn ffi_codex_file_to_diff_text_json(codex_json: String) -> String {
    codex_file_to_diff_text_json(&codex_json)
}

/// Sliding 3-slot edit window for native editors.
#[derive(uniffi::Object)]
pub struct FfiDocumentEditWindow {
    inner: Mutex<DocumentEditWindow>,
}

impl FfiDocumentEditWindow {
    fn with_inner<R>(&self, f: impl FnOnce(&DocumentEditWindow) -> R) -> R {
        let guard = self
            .inner
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner());
        f(&guard)
    }

    fn with_inner_mut<R>(&self, f: impl FnOnce(&mut DocumentEditWindow) -> R) -> R {
        let mut guard = self
            .inner
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner());
        f(&mut guard)
    }
}

/// Create a window when policy requires it; otherwise `null`.
#[uniffi::export]
pub fn ffi_document_edit_window_make(
    full_content: String,
    preferred_absolute_offset: u32,
) -> Option<Arc<FfiDocumentEditWindow>> {
    DocumentEditWindow::make(&full_content, preferred_absolute_offset as usize).map(|inner| {
        Arc::new(FfiDocumentEditWindow {
            inner: Mutex::new(inner),
        })
    })
}

#[uniffi::export]
impl FfiDocumentEditWindow {
    pub fn full_content(&self) -> String {
        self.with_inner(|w| w.full_content().to_string())
    }

    pub fn mounted_markdown(&self) -> String {
        self.with_inner(|w| w.mounted_markdown().to_string())
    }

    pub fn center_index(&self) -> u32 {
        self.with_inner(|w| w.center_index() as u32)
    }

    pub fn segment_count(&self) -> u32 {
        self.with_inner(|w| w.segment_count() as u32)
    }

    pub fn mounted_absolute_range(&self) -> FfiUtf16Range {
        self.with_inner(|w| {
            let range = w.mounted_absolute_range();
            FfiUtf16Range {
                location: range.location as u32,
                length: range.length as u32,
            }
        })
    }

    pub fn mounted_segment_range(&self) -> FfiSegmentRange {
        self.with_inner(|w| {
            let (lower, upper) = w.mounted_segment_range();
            FfiSegmentRange {
                lower: lower as u32,
                upper: upper as u32,
            }
        })
    }

    pub fn can_shift_backward(&self) -> bool {
        self.with_inner(|w| w.can_shift_backward())
    }

    pub fn can_shift_forward(&self) -> bool {
        self.with_inner(|w| w.can_shift_forward())
    }

    pub fn absolute_offset(&self, from_local: u32) -> u32 {
        self.with_inner(|w| w.absolute_offset(from_local as usize) as u32)
    }

    pub fn local_offset(&self, from_absolute: u32) -> Option<u32> {
        self.with_inner(|w| w.local_offset(from_absolute as usize).map(|v| v as u32))
    }

    pub fn local_line(&self, global_line: u32) -> Option<u32> {
        self.with_inner(|w| w.local_line(global_line as usize).map(|v| v as u32))
    }

    pub fn splice(&self, local_markdown: String) {
        self.with_inner_mut(|w| w.splice(&local_markdown));
    }

    pub fn replace_full_content(&self, next_full: String, preferred_absolute_offset: u32) {
        self.with_inner_mut(|w| {
            w.replace_full_content(&next_full, preferred_absolute_offset as usize)
        });
    }

    pub fn shift(&self, delta: i32) -> bool {
        self.with_inner_mut(|w| w.shift(delta as isize))
    }

    pub fn focus_absolute_offset(&self, absolute_offset: u32) {
        self.with_inner_mut(|w| w.focus_absolute_offset(absolute_offset as usize));
    }

    pub fn focus_global_line(&self, global_line: u32) {
        self.with_inner_mut(|w| w.focus_global_line(global_line as usize));
    }
}
