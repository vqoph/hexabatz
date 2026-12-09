//! Whitespace-collapsed visible-text search.

use crate::edit_window::{slice_utf16, utf16_len, Utf16Range};

use super::{
    index::{build_visible_text_index, visible_range_to_segments},
    FindMatch, Utf16RangeJson, MAX_FIND_MATCHES,
};

/// Collapsed search string + per-UTF-16-unit spans into the pre-collapse visible index.
///
/// Visual editors collapse runs of spaces/tabs/soft newlines to a single space while keeping
/// paragraph breaks (`\n\n`). Matching against this view makes `tarte aux fraise` hit
/// `Tarte aux  fraise` and soft-wrapped `Tarte aux\nfraise`.
struct CollapsedHaystack {
    text: String,
    /// For each UTF-16 unit in `text`, the inclusive-exclusive UTF-16 range in the
    /// original visible index text that unit covers.
    unit_spans: Vec<(usize, usize)>,
}

fn normalize_find_query(query: &str) -> String {
    let mut out = String::with_capacity(query.len());
    let mut pending_space = false;
    for ch in query.chars() {
        if ch.is_whitespace() {
            if !out.is_empty() {
                pending_space = true;
            }
            continue;
        }
        if pending_space {
            out.push(' ');
            pending_space = false;
        }
        out.push(ch);
    }
    out
}

fn collapse_visual_whitespace(source: &str) -> CollapsedHaystack {
    let mut text = String::with_capacity(source.len());
    let mut unit_spans: Vec<(usize, usize)> = Vec::with_capacity(source.len());
    let mut byte_i = 0usize;
    let mut utf16_i = 0usize;

    while byte_i < source.len() {
        if source.as_bytes()[byte_i..].starts_with(b"\n\n") {
            text.push('\n');
            unit_spans.push((utf16_i, utf16_i + 1));
            text.push('\n');
            unit_spans.push((utf16_i + 1, utf16_i + 2));
            byte_i += 2;
            utf16_i += 2;
            continue;
        }

        let ch = source[byte_i..].chars().next().expect("byte_i in bounds");
        if ch.is_whitespace() {
            let run_start = utf16_i;
            while byte_i < source.len() {
                if source.as_bytes()[byte_i..].starts_with(b"\n\n") {
                    break;
                }
                let next = source[byte_i..].chars().next().expect("byte_i in bounds");
                if !next.is_whitespace() {
                    break;
                }
                byte_i += next.len_utf8();
                utf16_i += next.len_utf16();
            }
            text.push(' ');
            unit_spans.push((run_start, utf16_i));
            continue;
        }

        let start = utf16_i;
        text.push(ch);
        let units = ch.len_utf16();
        for u in 0..units {
            unit_spans.push((start + u, start + u + 1));
        }
        byte_i += ch.len_utf8();
        utf16_i += units;
    }

    CollapsedHaystack { text, unit_spans }
}

pub fn find_visible_text(
    markdown: &str,
    query: &str,
    case_sensitive: bool,
) -> Vec<FindMatch> {
    if query.is_empty() {
        return Vec::new();
    }
    let index = build_visible_text_index(markdown);
    let raw_haystack = if case_sensitive {
        index.text.clone()
    } else {
        index.text.to_lowercase()
    };
    let haystack = collapse_visual_whitespace(&raw_haystack);
    let needle_raw = if case_sensitive {
        query.to_string()
    } else {
        query.to_lowercase()
    };
    let needle = normalize_find_query(&needle_raw);
    let needle_utf16_len = utf16_len(&needle);
    if needle_utf16_len == 0 || needle.is_empty() {
        return Vec::new();
    }

    // Use UTF-8 `str::find` (linear) instead of per-UTF-16-unit `slice_utf16` (quadratic).
    let mut matches = Vec::new();
    let mut byte_start = 0usize;
    let mut utf16_prefix = 0usize;
    while byte_start < haystack.text.len() && matches.len() < MAX_FIND_MATCHES {
        let Some(rel) = haystack.text[byte_start..].find(needle.as_str()) else {
            break;
        };
        let match_byte = byte_start + rel;
        utf16_prefix += utf16_len(&haystack.text[byte_start..match_byte]);
        let collapsed_start = utf16_prefix;
        let collapsed_end = collapsed_start + needle_utf16_len;
        if collapsed_end > haystack.unit_spans.len() || collapsed_start >= collapsed_end {
            break;
        }
        let vis_start = haystack.unit_spans[collapsed_start].0;
        let vis_end = haystack.unit_spans[collapsed_end - 1].1;
        let segments = visible_range_to_segments(&index, vis_start, vis_end);
        if !segments.is_empty() {
            matches.push(FindMatch {
                segments: segments.into_iter().map(Into::into).collect(),
            });
        }
        // Advance past this match (non-overlapping), tracking UTF-16 cursor.
        let after_byte = match_byte + needle.len();
        utf16_prefix += needle_utf16_len;
        byte_start = after_byte;
    }
    matches
}

pub fn find_visible_text_json(
    markdown: &str,
    query: &str,
    case_sensitive: bool,
) -> String {
    serde_json::to_string(&find_visible_text(markdown, query, case_sensitive))
        .unwrap_or_else(|_| "[]".into())
}

/// Find visible text inside a UTF-16 subrange of `markdown`.
///
/// Match locations are **absolute** (relative to the full `markdown` string), so callers
/// can aggregate progressive segment scans without a second remap.
pub fn find_visible_text_in_range(
    markdown: &str,
    query: &str,
    case_sensitive: bool,
    range: Utf16Range,
) -> Vec<FindMatch> {
    if query.is_empty() || range.length == 0 {
        return Vec::new();
    }
    let slice = slice_utf16(markdown, range);
    if slice.is_empty() {
        return Vec::new();
    }
    let base = range.location;
    find_visible_text(&slice, query, case_sensitive)
        .into_iter()
        .map(|m| FindMatch {
            segments: m
                .segments
                .into_iter()
                .map(|seg| Utf16RangeJson {
                    location: seg.location.saturating_add(base as u32),
                    length: seg.length,
                })
                .collect(),
        })
        .collect()
}

pub fn find_visible_text_in_range_json(
    markdown: &str,
    query: &str,
    case_sensitive: bool,
    range_location: usize,
    range_length: usize,
) -> String {
    let matches = find_visible_text_in_range(
        markdown,
        query,
        case_sensitive,
        Utf16Range {
            location: range_location,
            length: range_length,
        },
    );
    serde_json::to_string(&matches).unwrap_or_else(|_| "[]".into())
}
