//! Replace visible-text matches in source markdown.

use crate::edit_window::{slice_utf16, utf16_len, Utf16Range};

use super::search::find_visible_text;

fn replace_segments(markdown: &str, segments: &[Utf16Range], replacement: &str) -> String {
    if segments.is_empty() {
        return markdown.to_string();
    }
    let mut sorted: Vec<Utf16Range> = segments.to_vec();
    sorted.sort_by_key(|r| r.location);
    let mut result = markdown.to_string();
    for seg in sorted.iter().rev() {
        let before = slice_utf16(
            &result,
            Utf16Range {
                location: 0,
                length: seg.location,
            },
        );
        let after = slice_utf16(
            &result,
            Utf16Range {
                location: seg.end(),
                length: utf16_len(&result).saturating_sub(seg.end()),
            },
        );
        result = format!("{before}{after}");
    }
    if let Some(first) = sorted.first() {
        let before = slice_utf16(
            &result,
            Utf16Range {
                location: 0,
                length: first.location,
            },
        );
        let after = slice_utf16(
            &result,
            Utf16Range {
                location: first.location,
                length: utf16_len(&result).saturating_sub(first.location),
            },
        );
        result = format!("{before}{replacement}{after}");
    }
    result
}

pub fn replace_visible_match(
    markdown: &str,
    match_index: usize,
    query: &str,
    replacement: &str,
    case_sensitive: bool,
) -> String {
    let matches = find_visible_text(markdown, query, case_sensitive);
    let Some(find_match) = matches.get(match_index) else {
        return markdown.to_string();
    };
    let segments: Vec<Utf16Range> = find_match
        .segments
        .iter()
        .map(|s| Utf16Range {
            location: s.location as usize,
            length: s.length as usize,
        })
        .collect();
    replace_segments(markdown, &segments, replacement)
}

pub fn replace_all_visible_matches(
    markdown: &str,
    query: &str,
    replacement: &str,
    case_sensitive: bool,
) -> String {
    let matches = find_visible_text(markdown, query, case_sensitive);
    if matches.is_empty() {
        return markdown.to_string();
    }
    let mut result = markdown.to_string();
    for find_match in matches.iter().rev() {
        let segments: Vec<Utf16Range> = find_match
            .segments
            .iter()
            .map(|s| Utf16Range {
                location: s.location as usize,
                length: s.length as usize,
            })
            .collect();
        result = replace_segments(&result, &segments, replacement);
    }
    result
}
