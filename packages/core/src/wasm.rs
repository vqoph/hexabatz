//! wasm-bindgen surface for the web TipTap / Nest facade.
//! Build: `bash scripts/build-wasm.sh` (wasm-pack → shared pkg + web public/).

use crate::canonical_markdown::{
    chapter_marker, escape_chapter_marker_title, insert_note_link, link_markdown,
    normalize_canonical_markdown,
};
use crate::chapter_marker::{
    can_move_chapter_marker, chapter_title_from_line, is_chapter_marker_line,
    move_chapter_marker_line, move_chapter_marker_line_by_steps, rewrite_chapter_marker_title,
    rewrite_chapter_marker_title_at_line, ChapterMoveDirection,
};
use crate::codex;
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
    DocumentEditWindow, DocumentSegmentIndex, Utf16Range,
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
    split_dialogue_turns, split_dialogue_turns_json, strip_blockquote_prefix,
    strip_dialogue_prefix, strip_heading_prefix, strip_list_bullet_prefix, strip_list_ordered_prefix,
};
use crate::notes::{
    normalize_note_link_labels, parse_document_chapters, parse_note_links,
    renumber_note_links_json, resolve_document_notes_json,
};
use crate::outline::{parse_document_outline, resolve_outline_line_target};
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
use js_sys::Object;
use wasm_bindgen::prelude::*;

fn range_to_js(range: Utf16Range) -> JsValue {
    let obj = Object::new();
    let _ = js_sys::Reflect::set(
        &obj,
        &JsValue::from_str("location"),
        &JsValue::from(range.location as u32),
    );
    let _ = js_sys::Reflect::set(
        &obj,
        &JsValue::from_str("length"),
        &JsValue::from(range.length as u32),
    );
    obj.into()
}

fn segment_range_to_js(lower: usize, upper: usize) -> JsValue {
    let obj = Object::new();
    let _ = js_sys::Reflect::set(
        &obj,
        &JsValue::from_str("lower"),
        &JsValue::from(lower as u32),
    );
    let _ = js_sys::Reflect::set(
        &obj,
        &JsValue::from_str("upper"),
        &JsValue::from(upper as u32),
    );
    obj.into()
}

fn locale_from_raw(raw: Option<String>) -> TypographyLocale {
    resolve_typography_locale(raw.as_deref())
}

#[wasm_bindgen(js_name = shouldUseEditWindow)]
pub fn wasm_should_use_edit_window(content_utf16_count: u32) -> bool {
    should_use_edit_window(content_utf16_count as usize)
}

#[wasm_bindgen(js_name = canShiftEditWindow)]
pub fn wasm_can_shift_edit_window(
    is_focused: bool,
    milliseconds_since_last_edit: Option<f64>,
) -> bool {
    can_shift_edit_window(
        is_focused,
        milliseconds_since_last_edit.map(|ms| ms.max(0.0) as u64),
    )
}

#[wasm_bindgen(js_name = utf16Len)]
pub fn wasm_utf16_len(text: &str) -> u32 {
    utf16_len(text) as u32
}

#[wasm_bindgen(js_name = segmentCount)]
pub fn wasm_segment_count(markdown: &str) -> u32 {
    DocumentSegmentIndex::build(markdown).count() as u32
}

#[wasm_bindgen(js_name = segmentRangesJson)]
pub fn wasm_segment_ranges_json(markdown: &str) -> String {
    segment_ranges_json(markdown)
}

#[wasm_bindgen(js_name = parseDocumentOutlineJson)]
pub fn wasm_parse_outline_json(markdown: &str) -> String {
    let outline = parse_document_outline(markdown);
    serde_json::to_string(&outline).unwrap_or_else(|_| "{\"headings\":[]}".into())
}

/// `OutlineLineTarget` JSON for a 1-based markdown line, or `"null"`.
#[wasm_bindgen(js_name = resolveOutlineLineTargetJson)]
pub fn wasm_resolve_outline_line_target_json(markdown: &str, line: u32) -> String {
    serde_json::to_string(&resolve_outline_line_target(markdown, line as usize))
        .unwrap_or_else(|_| "null".into())
}

#[wasm_bindgen(js_name = resolveDocumentTypographyId)]
pub fn wasm_resolve_typography(raw: Option<String>) -> String {
    resolve_document_typography_id(raw.as_deref())
}

#[wasm_bindgen(js_name = resolveTypographyLocale)]
pub fn wasm_resolve_typography_locale(language: Option<String>) -> String {
    match resolve_typography_locale(language.as_deref()) {
        TypographyLocale::Fr => "fr".into(),
        TypographyLocale::En => "en".into(),
    }
}

#[wasm_bindgen(js_name = applyDocumentTypography)]
pub fn wasm_apply_typography(text: &str, locale: Option<String>) -> String {
    apply_document_typography(text, locale_from_raw(locale))
}

#[wasm_bindgen(js_name = stripTypographyToWire)]
pub fn wasm_strip_typography(text: &str) -> String {
    strip_typography_to_wire(text)
}

/// Plain preview. `keepNewlines` defaults to `false` (collapse whitespace).
#[wasm_bindgen(js_name = toPlainPreview)]
pub fn wasm_to_plain_preview(markdown: &str, keep_newlines: Option<bool>) -> String {
    to_plain_preview(markdown, keep_newlines.unwrap_or(false))
}

/// Default context lines kept around change hunks (`DEFAULT_DIFF_CONTEXT`).
#[wasm_bindgen(js_name = defaultDiffContext)]
pub fn wasm_default_diff_context() -> u32 {
    DEFAULT_DIFF_CONTEXT as u32
}

/// Line diff (LCS) as JSON `DiffLine[]` (camelCase; matches web history viewer).
#[wasm_bindgen(js_name = diffLinesJson)]
pub fn wasm_diff_lines_json(before: &str, after: &str) -> String {
    diff_lines_json(before, after)
}

/// Summarize a `DiffLine[]` JSON payload → `{ additions, deletions }`.
#[wasm_bindgen(js_name = summarizeDiffJson)]
pub fn wasm_summarize_diff_json(lines_json: &str) -> String {
    summarize_diff_json(lines_json)
}

/// Collapse long equal runs in a `DiffLine[]` JSON payload.
///
/// `context` defaults to [`DEFAULT_DIFF_CONTEXT`] when omitted/`undefined`.
#[wasm_bindgen(js_name = collapseUnchangedLinesJson)]
pub fn wasm_collapse_unchanged_lines_json(lines_json: &str, context: Option<u32>) -> String {
    collapse_unchanged_lines_json(lines_json, context.map(|c| c as usize))
}

#[wasm_bindgen(js_name = findVisibleTextJson)]
pub fn wasm_find_visible_text_json(markdown: &str, query: &str, case_sensitive: bool) -> String {
    find_visible_text_json(markdown, query, case_sensitive)
}

/// Find in a UTF-16 subrange; match locations are absolute in `markdown`.
#[wasm_bindgen(js_name = findVisibleTextInRangeJson)]
pub fn wasm_find_visible_text_in_range_json(
    markdown: &str,
    query: &str,
    case_sensitive: bool,
    range_location: u32,
    range_length: u32,
) -> String {
    find_visible_text_in_range_json(
        markdown,
        query,
        case_sensitive,
        range_location as usize,
        range_length as usize,
    )
}

#[wasm_bindgen(js_name = replaceVisibleMatch)]
pub fn wasm_replace_visible_match(
    markdown: &str,
    match_index: u32,
    query: &str,
    replacement: &str,
    case_sensitive: bool,
) -> String {
    replace_visible_match(
        markdown,
        match_index as usize,
        query,
        replacement,
        case_sensitive,
    )
}

#[wasm_bindgen(js_name = replaceAllVisibleMatches)]
pub fn wasm_replace_all_visible_matches(
    markdown: &str,
    query: &str,
    replacement: &str,
    case_sensitive: bool,
) -> String {
    replace_all_visible_matches(markdown, query, replacement, case_sensitive)
}

#[wasm_bindgen(js_name = normalizeCanonicalMarkdown)]
pub fn wasm_normalize_canonical_markdown(markdown: &str) -> String {
    normalize_canonical_markdown(markdown)
}

#[wasm_bindgen(js_name = escapeChapterMarkerTitle)]
pub fn wasm_escape_chapter_marker_title(title: &str) -> String {
    escape_chapter_marker_title(title)
}

#[wasm_bindgen(js_name = chapterMarker)]
pub fn wasm_chapter_marker(title: &str) -> String {
    chapter_marker(title)
}

#[wasm_bindgen(js_name = insertNoteLink)]
pub fn wasm_insert_note_link(id: &str, display_number: u32) -> String {
    insert_note_link(id, display_number)
}

#[wasm_bindgen(js_name = linkMarkdown)]
pub fn wasm_link_markdown(label: &str, url: &str) -> String {
    link_markdown(label, url)
}

// —— Pandoc-like pack (wire emitters + prefix matchers) ——

#[wasm_bindgen(js_name = emitStrikethrough)]
pub fn wasm_emit_strikethrough(text: &str) -> String {
    emit_strikethrough(text)
}

#[wasm_bindgen(js_name = emitSubscript)]
pub fn wasm_emit_subscript(text: &str) -> String {
    emit_subscript(text)
}

#[wasm_bindgen(js_name = emitSuperscript)]
pub fn wasm_emit_superscript(text: &str) -> String {
    emit_superscript(text)
}

#[wasm_bindgen(js_name = emitSmallcaps)]
pub fn wasm_emit_smallcaps(text: &str) -> String {
    emit_smallcaps(text)
}

#[wasm_bindgen(js_name = emitUnderlineSpan)]
pub fn wasm_emit_underline_span(text: &str) -> String {
    emit_underline_span(text)
}

#[wasm_bindgen(js_name = emitMathInline)]
pub fn wasm_emit_math_inline(latex: &str) -> String {
    emit_math_inline(latex)
}

#[wasm_bindgen(js_name = emitMathBlock)]
pub fn wasm_emit_math_block(latex: &str) -> String {
    emit_math_block(latex)
}

#[wasm_bindgen(js_name = emitCitation)]
pub fn wasm_emit_citation(key: &str, locator: Option<String>) -> String {
    emit_citation(key, locator.as_deref())
}

#[wasm_bindgen(js_name = matchStrikethroughPrefixJson)]
pub fn wasm_match_strikethrough_prefix_json(src: &str) -> String {
    match_strikethrough_prefix_json(src)
}

#[wasm_bindgen(js_name = matchSubscriptPrefixJson)]
pub fn wasm_match_subscript_prefix_json(src: &str) -> String {
    match_subscript_prefix_json(src)
}

#[wasm_bindgen(js_name = matchSuperscriptPrefixJson)]
pub fn wasm_match_superscript_prefix_json(src: &str) -> String {
    match_superscript_prefix_json(src)
}

#[wasm_bindgen(js_name = matchSmallcapsPrefixJson)]
pub fn wasm_match_smallcaps_prefix_json(src: &str) -> String {
    match_smallcaps_prefix_json(src)
}

#[wasm_bindgen(js_name = matchUnderlineSpanPrefixJson)]
pub fn wasm_match_underline_span_prefix_json(src: &str) -> String {
    match_underline_span_prefix_json(src)
}

#[wasm_bindgen(js_name = matchMathInlinePrefixJson)]
pub fn wasm_match_math_inline_prefix_json(src: &str) -> String {
    match_math_inline_prefix_json(src)
}

#[wasm_bindgen(js_name = matchMathBlockPrefixJson)]
pub fn wasm_match_math_block_prefix_json(src: &str) -> String {
    match_math_block_prefix_json(src)
}

#[wasm_bindgen(js_name = matchCitationPrefixJson)]
pub fn wasm_match_citation_prefix_json(src: &str) -> String {
    match_citation_prefix_json(src)
}

#[wasm_bindgen(js_name = matchPairedMarkerPrefixJson)]
pub fn wasm_match_paired_marker_prefix_json(src: &str) -> String {
    match_paired_marker_prefix_json(src)
}

#[wasm_bindgen(js_name = matchItalicStarPrefixJson)]
pub fn wasm_match_italic_star_prefix_json(src: &str) -> String {
    match_italic_star_prefix_json(src)
}

#[wasm_bindgen(js_name = matchItalicUnderscorePrefixJson)]
pub fn wasm_match_italic_underscore_prefix_json(src: &str, prev_is_ascii_alnum: bool) -> String {
    match_italic_underscore_prefix_json(src, prev_is_ascii_alnum)
}

#[wasm_bindgen(js_name = matchCodeInlinePrefixJson)]
pub fn wasm_match_code_inline_prefix_json(src: &str) -> String {
    match_code_inline_prefix_json(src)
}

#[wasm_bindgen(js_name = pandocInlineStart)]
pub fn wasm_pandoc_inline_start(src: &str, kind: &str) -> i32 {
    pandoc_inline_start(src, kind)
}

#[wasm_bindgen(js_name = isDialogueLine)]
pub fn wasm_is_dialogue_line(line: &str) -> bool {
    is_dialogue_line(line)
}

#[wasm_bindgen(js_name = canonicalizeDialoguePrefix)]
pub fn wasm_canonicalize_dialogue_prefix(text: &str) -> String {
    canonicalize_dialogue_prefix(text)
}

#[wasm_bindgen(js_name = stripDialoguePrefix)]
pub fn wasm_strip_dialogue_prefix(text: &str) -> String {
    strip_dialogue_prefix(text)
}

/// Split mid-line dialogue turns; returns a JS string array.
#[wasm_bindgen(js_name = splitDialogueTurns)]
pub fn wasm_split_dialogue_turns(line: &str) -> js_sys::Array {
    let arr = js_sys::Array::new();
    for part in split_dialogue_turns(line) {
        arr.push(&JsValue::from_str(&part));
    }
    arr
}

/// Same as [`wasm_split_dialogue_turns`] but as a JSON string array.
#[wasm_bindgen(js_name = splitDialogueTurnsJson)]
pub fn wasm_split_dialogue_turns_json(line: &str) -> String {
    split_dialogue_turns_json(line)
}

#[wasm_bindgen(js_name = parseInlineSpansJson)]
pub fn wasm_parse_inline_spans_json(markdown: &str) -> String {
    parse_inline_spans_json(markdown)
}

#[wasm_bindgen(js_name = classifyMarkdownLineJson)]
pub fn wasm_classify_markdown_line_json(line: &str) -> String {
    classify_markdown_line_json(line)
}

#[wasm_bindgen(js_name = stripHeadingPrefix)]
pub fn wasm_strip_heading_prefix(line: &str) -> String {
    strip_heading_prefix(line)
}

#[wasm_bindgen(js_name = stripListBulletPrefix)]
pub fn wasm_strip_list_bullet_prefix(line: &str) -> String {
    strip_list_bullet_prefix(line)
}

#[wasm_bindgen(js_name = stripListOrderedPrefix)]
pub fn wasm_strip_list_ordered_prefix(line: &str) -> String {
    strip_list_ordered_prefix(line)
}

#[wasm_bindgen(js_name = stripBlockquotePrefix)]
pub fn wasm_strip_blockquote_prefix(line: &str) -> String {
    strip_blockquote_prefix(line)
}

#[wasm_bindgen(js_name = isChapterMarkerLine)]
pub fn wasm_is_chapter_marker_line(line: &str) -> bool {
    is_chapter_marker_line(line)
}

#[wasm_bindgen(js_name = chapterTitleFromLine)]
pub fn wasm_chapter_title_from_line(line: &str) -> Option<String> {
    chapter_title_from_line(line)
}

#[wasm_bindgen(js_name = rewriteChapterMarkerTitle)]
pub fn wasm_rewrite_chapter_marker_title(line: &str, title: &str) -> String {
    rewrite_chapter_marker_title(line, title)
}

#[wasm_bindgen(js_name = rewriteChapterMarkerTitleAtLine)]
pub fn wasm_rewrite_chapter_marker_title_at_line(
    markdown: &str,
    line_index_1_based: u32,
    title: &str,
) -> String {
    rewrite_chapter_marker_title_at_line(markdown, line_index_1_based as usize, title)
}

#[wasm_bindgen(js_name = canMoveChapterMarker)]
pub fn wasm_can_move_chapter_marker(markdown: &str, line: u32, direction: &str) -> bool {
    let Some(dir) = ChapterMoveDirection::parse(direction) else {
        return false;
    };
    can_move_chapter_marker(markdown, line as usize, dir)
}

#[wasm_bindgen(js_name = moveChapterMarkerLine)]
pub fn wasm_move_chapter_marker_line(markdown: &str, line: u32, direction: &str) -> String {
    let Some(dir) = ChapterMoveDirection::parse(direction) else {
        return markdown.to_string();
    };
    move_chapter_marker_line(markdown, line as usize, dir)
}

#[wasm_bindgen(js_name = moveChapterMarkerLineBySteps)]
pub fn wasm_move_chapter_marker_line_by_steps(markdown: &str, line: u32, steps: i32) -> String {
    move_chapter_marker_line_by_steps(markdown, line as usize, steps)
}

#[wasm_bindgen(js_name = parseNoteLinksJson)]
pub fn wasm_parse_note_links_json(markdown: &str) -> String {
    serde_json::to_string(&parse_note_links(markdown)).unwrap_or_else(|_| "[]".into())
}

#[wasm_bindgen(js_name = parseDocumentChaptersJson)]
pub fn wasm_parse_document_chapters_json(markdown: &str) -> String {
    serde_json::to_string(&parse_document_chapters(markdown)).unwrap_or_else(|_| "[]".into())
}

#[wasm_bindgen(js_name = resolveDocumentNotesJson)]
pub fn wasm_resolve_notes_json(markdown: &str, records_json: &str) -> String {
    resolve_document_notes_json(markdown, records_json)
}

#[wasm_bindgen(js_name = renumberNoteLinksJson)]
pub fn wasm_renumber_notes_json(markdown: &str, records_json: &str) -> String {
    renumber_note_links_json(markdown, records_json)
}

#[wasm_bindgen(js_name = normalizeNoteLinkLabels)]
pub fn wasm_normalize_note_labels(markdown: &str) -> String {
    normalize_note_link_labels(markdown)
}

#[wasm_bindgen(js_name = resolveDocumentPageLayoutJson)]
pub fn wasm_resolve_page_layout_json(raw_json: &str) -> String {
    resolve_document_page_layout_json(raw_json)
}

#[wasm_bindgen(js_name = resolvePageGeometryJson)]
pub fn wasm_resolve_page_geometry_json(layout_json: &str) -> String {
    resolve_page_geometry_json(layout_json)
}

#[wasm_bindgen(js_name = resolvePageTypographyJson)]
pub fn wasm_resolve_page_typography_json(layout_json: &str) -> String {
    resolve_page_typography_json(layout_json)
}

#[wasm_bindgen(js_name = resolvePagePreviewScale)]
pub fn wasm_resolve_page_preview_scale(layout_json: &str, available_width_px: Option<f64>) -> f64 {
    resolve_page_preview_scale_json(layout_json, available_width_px)
}

#[wasm_bindgen(js_name = resolvePagePreviewGeometryJson)]
pub fn wasm_resolve_page_preview_geometry_json(
    layout_json: &str,
    available_width_px: Option<f64>,
) -> String {
    resolve_page_preview_geometry_json(layout_json, available_width_px)
}

/// Parse wire type; returns `undefined` when unknown.
#[wasm_bindgen(js_name = parseDocumentType)]
pub fn wasm_parse_document_type(wire: &str) -> Option<String> {
    DocumentType::parse(wire).map(|t| t.as_str().to_string())
}

#[wasm_bindgen(js_name = canDocumentHaveChapters)]
pub fn wasm_can_document_have_chapters(document_type: &str) -> bool {
    can_document_have_chapters_str(document_type)
}

#[wasm_bindgen(js_name = canDocumentHaveNotes)]
pub fn wasm_can_document_have_notes(document_type: &str) -> bool {
    can_document_have_notes_str(document_type)
}

#[wasm_bindgen(js_name = canDocumentHaveCodex)]
pub fn wasm_can_document_have_codex(document_type: &str) -> bool {
    can_document_have_codex_str(document_type)
}

#[wasm_bindgen(js_name = canDocumentHaveHeadings)]
pub fn wasm_can_document_have_headings(document_type: &str) -> bool {
    can_document_have_headings_str(document_type)
}

#[wasm_bindgen(js_name = canDocumentHaveLinks)]
pub fn wasm_can_document_have_links(document_type: &str) -> bool {
    can_document_have_links_str(document_type)
}

#[wasm_bindgen(js_name = canDocumentHaveBlockquotes)]
pub fn wasm_can_document_have_blockquotes(document_type: &str) -> bool {
    can_document_have_blockquotes_str(document_type)
}

#[wasm_bindgen(js_name = canDocumentHavePagesView)]
pub fn wasm_can_document_have_pages_view(document_type: &str) -> bool {
    can_document_have_pages_view_str(document_type)
}

// --- Codex (stateless JSON helpers) ---

#[wasm_bindgen(js_name = documentOrderIdsJson)]
pub fn wasm_document_order_ids_json(keys_json: &str) -> String {
    codex::document_order_ids_json(keys_json)
}

#[wasm_bindgen(js_name = codexViewsJson)]
pub fn wasm_codex_views_json(keys_json: &str) -> String {
    codex::codex_views_json(keys_json)
}

#[wasm_bindgen(js_name = filterCardsJson)]
pub fn wasm_filter_cards_json(cards_json: &str, query: &str) -> String {
    codex::filter_cards_json(cards_json, query)
}

#[wasm_bindgen(js_name = codexFileToDiffTextJson)]
pub fn wasm_codex_file_to_diff_text_json(codex_json: &str) -> String {
    codex::codex_file_to_diff_text_json(codex_json)
}

/// Returns mounted markdown when an edit window is required; otherwise `undefined`.
#[wasm_bindgen(js_name = editWindowMountedMarkdown)]
pub fn wasm_edit_window_mounted(
    full_content: &str,
    preferred_absolute_offset: u32,
) -> Option<String> {
    DocumentEditWindow::make(full_content, preferred_absolute_offset as usize)
        .map(|w| w.mounted_markdown().to_string())
}

/// Paginate boxes from JSON (same shape as UniFFI `ffi_paginate_json`).
#[wasm_bindgen(js_name = paginateDocumentJson)]
pub fn wasm_paginate_json(input_json: &str) -> String {
    paginate_document_json(input_json)
}

/// Measure markdown → boxes/lines using injected font-advance metrics JSON.
///
/// `layout_json`: `{ preset, … }` page layout.  
/// `metrics_json`: [`FontAdvanceMetrics`] (`id`, `unitsPerEm`, `advances`, `fallbackAdvance`).
#[wasm_bindgen(js_name = measureMarkdownPageBoxesJson)]
pub fn wasm_measure_markdown_page_boxes_json(
    markdown: &str,
    layout_json: &str,
    metrics_json: &str,
) -> String {
    measure_markdown_page_boxes_json(markdown, layout_json, metrics_json)
}

/// Sliding 3-slot edit window for TipTap (mirrors former TS `DocumentEditWindow`).
#[wasm_bindgen(js_name = DocumentEditWindow)]
pub struct WasmDocumentEditWindow {
    inner: DocumentEditWindow,
}

#[wasm_bindgen(js_class = DocumentEditWindow)]
impl WasmDocumentEditWindow {
    /// Create a window when policy requires it; otherwise `undefined`.
    #[wasm_bindgen]
    pub fn make(
        full_content: &str,
        preferred_absolute_offset: Option<u32>,
    ) -> Option<WasmDocumentEditWindow> {
        let offset = preferred_absolute_offset.unwrap_or(0) as usize;
        DocumentEditWindow::make(full_content, offset).map(|inner| WasmDocumentEditWindow { inner })
    }

    #[wasm_bindgen(getter, js_name = fullContent)]
    pub fn full_content(&self) -> String {
        self.inner.full_content().to_string()
    }

    #[wasm_bindgen(getter, js_name = mountedMarkdown)]
    pub fn mounted_markdown(&self) -> String {
        self.inner.mounted_markdown().to_string()
    }

    #[wasm_bindgen(getter, js_name = centerIndex)]
    pub fn center_index(&self) -> u32 {
        self.inner.center_index() as u32
    }

    #[wasm_bindgen(getter, js_name = segmentCount)]
    pub fn segment_count(&self) -> u32 {
        self.inner.segment_count() as u32
    }

    /// `{ location, length }` absolute UTF-16 range of the mounted slice.
    #[wasm_bindgen(getter, js_name = mountedAbsoluteRange)]
    pub fn mounted_absolute_range(&self) -> JsValue {
        range_to_js(self.inner.mounted_absolute_range())
    }

    /// `{ lower, upper }` inclusive segment indices currently mounted.
    #[wasm_bindgen(getter, js_name = mountedSegmentRange)]
    pub fn mounted_segment_range(&self) -> JsValue {
        let (lower, upper) = self.inner.mounted_segment_range();
        segment_range_to_js(lower, upper)
    }

    #[wasm_bindgen(getter, js_name = canShiftBackward)]
    pub fn can_shift_backward(&self) -> bool {
        self.inner.can_shift_backward()
    }

    #[wasm_bindgen(getter, js_name = canShiftForward)]
    pub fn can_shift_forward(&self) -> bool {
        self.inner.can_shift_forward()
    }

    #[wasm_bindgen(js_name = absoluteOffset)]
    pub fn absolute_offset(&self, from_local: u32) -> u32 {
        self.inner.absolute_offset(from_local as usize) as u32
    }

    #[wasm_bindgen(js_name = localOffset)]
    pub fn local_offset(&self, from_absolute: u32) -> Option<u32> {
        self.inner
            .local_offset(from_absolute as usize)
            .map(|v| v as u32)
    }

    #[wasm_bindgen(js_name = localLine)]
    pub fn local_line(&self, global_line: u32) -> Option<u32> {
        self.inner
            .local_line(global_line as usize)
            .map(|v| v as u32)
    }

    #[wasm_bindgen]
    pub fn splice(&mut self, local_markdown: &str) {
        self.inner.splice(local_markdown);
    }

    #[wasm_bindgen(js_name = replaceFullContent)]
    pub fn replace_full_content(&mut self, next_full: &str, preferred_absolute_offset: u32) {
        self.inner
            .replace_full_content(next_full, preferred_absolute_offset as usize);
    }

    #[wasm_bindgen]
    pub fn shift(&mut self, delta: i32) -> bool {
        self.inner.shift(delta as isize)
    }

    #[wasm_bindgen(js_name = focusAbsoluteOffset)]
    pub fn focus_absolute_offset(&mut self, absolute_offset: u32) {
        self.inner.focus_absolute_offset(absolute_offset as usize);
    }

    #[wasm_bindgen(js_name = focusGlobalLine)]
    pub fn focus_global_line(&mut self, global_line: u32) {
        self.inner.focus_global_line(global_line as usize);
    }
}
