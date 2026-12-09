//! Ordered absolute UTF-16 ranges covering a document.
//! Port of `packages/shared/src/document/edit-window/segment-index.ts`.

use crate::markdown_subset::chapter_line_re;

use super::policy::{FALLBACK_CHUNK_UTF16, SOFT_WINDOW_CAP_UTF16};
use super::utf16::{utf16_len, Utf16Range};

/// Ordered absolute UTF-16 ranges covering a document (chapter markers or `\n\n` fallback).
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct DocumentSegmentIndex {
    ranges: Vec<Utf16Range>,
}

impl DocumentSegmentIndex {
    pub fn new(ranges: Vec<Utf16Range>) -> Self {
        Self { ranges }
    }

    pub fn ranges(&self) -> &[Utf16Range] {
        &self.ranges
    }

    pub fn count(&self) -> usize {
        self.ranges.len()
    }

    pub fn at(&self, index: usize) -> Utf16Range {
        self.ranges[index]
    }

    pub fn index_containing_absolute_offset(&self, offset: usize) -> Option<usize> {
        if self.ranges.is_empty() {
            return None;
        }
        let clamped = offset;
        for (index, range) in self.ranges.iter().enumerate() {
            let end = range.end();
            if index == self.ranges.len() - 1 {
                if clamped >= range.location {
                    return Some(index);
                }
            } else if clamped >= range.location && clamped < end {
                return Some(index);
            }
        }
        Some(self.ranges.len() - 1)
    }

    pub fn build(markdown: &str) -> Self {
        let length = utf16_len(markdown);
        if length == 0 {
            return Self::new(vec![Utf16Range {
                location: 0,
                length: 0,
            }]);
        }

        let chapter_starts = chapter_marker_starts(markdown);
        let raw = if !chapter_starts.is_empty() {
            ranges_from_starts(&chapter_starts, length, true)
        } else {
            vec![Utf16Range {
                location: 0,
                length,
            }]
        };

        let subdivided: Vec<Utf16Range> = raw
            .into_iter()
            .flat_map(|range| subdivide_if_needed(range, markdown))
            .collect();

        if subdivided.is_empty() {
            Self::new(vec![Utf16Range {
                location: 0,
                length,
            }])
        } else {
            Self::new(subdivided)
        }
    }
}

fn normalize_lines(markdown: &str) -> Vec<&str> {
    markdown.split('\n').collect()
}

fn chapter_marker_starts(markdown: &str) -> Vec<usize> {
    let lines = normalize_lines(markdown);
    let mut starts = Vec::new();
    let mut offset = 0usize;
    for (index, line) in lines.iter().enumerate() {
        // Strip trailing `\r` for `\r\n` documents (split on `\n` only).
        let trimmed = line.strip_suffix('\r').unwrap_or(line);
        if chapter_line_re().is_match(trimmed) {
            starts.push(offset);
        }
        offset += utf16_len(line);
        if index + 1 < lines.len() {
            offset += 1; // `\n`
        }
    }
    starts
}

fn ranges_from_starts(
    starts: &[usize],
    total_length: usize,
    include_preamble_at_zero: bool,
) -> Vec<Utf16Range> {
    if starts.is_empty() {
        return vec![Utf16Range {
            location: 0,
            length: total_length,
        }];
    }

    let mut segment_starts: Vec<usize> = starts.to_vec();
    if include_preamble_at_zero {
        if segment_starts[0] > 0 {
            // TS sets starts[0] = 0 when first marker is past preamble
            segment_starts[0] = 0;
        } else if segment_starts[0] != 0 {
            segment_starts.insert(0, 0);
        }
    }

    segment_starts.sort_unstable();
    segment_starts.dedup();
    if segment_starts.first().copied() != Some(0) {
        segment_starts.insert(0, 0);
    }

    let mut ranges = Vec::new();
    for index in 0..segment_starts.len() {
        let start = segment_starts[index];
        let end = if index + 1 < segment_starts.len() {
            segment_starts[index + 1]
        } else {
            total_length
        };
        ranges.push(Utf16Range {
            location: start,
            length: end.saturating_sub(start),
        });
    }
    ranges
}

fn subdivide_if_needed(range: Utf16Range, markdown: &str) -> Vec<Utf16Range> {
    if range.length <= FALLBACK_CHUNK_UTF16 && range.length <= SOFT_WINDOW_CAP_UTF16 {
        return vec![range];
    }
    split_on_paragraph_boundaries(range, markdown, FALLBACK_CHUNK_UTF16)
}

pub fn split_on_paragraph_boundaries(
    range: Utf16Range,
    markdown: &str,
    target_chunk: usize,
) -> Vec<Utf16Range> {
    if range.length == 0 {
        return vec![range];
    }
    let end = range.end();
    let mut pieces = Vec::new();
    let mut cursor = range.location;

    while cursor < end {
        let remaining = end - cursor;
        if remaining <= target_chunk {
            pieces.push(Utf16Range {
                location: cursor,
                length: remaining,
            });
            break;
        }

        let ideal_end = (cursor + target_chunk).min(end);
        let haystack = super::utf16::slice_utf16(
            markdown,
            Utf16Range {
                location: cursor,
                length: ideal_end - cursor,
            },
        );

        let mut cut = ideal_end;
        if let Some(double) = haystack.rfind("\n\n") {
            cut = cursor + utf16_len(&haystack[..double]) + 2;
        } else if let Some(single) = haystack.rfind('\n') {
            cut = cursor + utf16_len(&haystack[..single]) + 1;
        }

        if cut <= cursor {
            cut = (cursor + target_chunk).min(end);
        }
        pieces.push(Utf16Range {
            location: cursor,
            length: cut - cursor,
        });
        cursor = cut;
    }

    if pieces.is_empty() {
        vec![range]
    } else {
        pieces
    }
}
