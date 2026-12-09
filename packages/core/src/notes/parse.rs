//! Parse note links and chapter markers.
//! Port of `parse-note-links.ts` / `parse-document-chapters.ts`.

use super::citation::find_note_links_in_line;
use crate::edit_window::utf16_len;
use crate::markdown_subset::chapter_line_re;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DocumentChapter {
    pub line: usize,
    pub title: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ParsedNoteLink {
    pub note_id: String,
    pub line: usize,
    pub label: String,
    pub start: usize,
    pub end: usize,
}

pub fn parse_document_chapters(markdown: &str) -> Vec<DocumentChapter> {
    let mut chapters = Vec::new();
    for (i, line) in markdown.split('\n').enumerate() {
        let line = line.strip_suffix('\r').unwrap_or(line);
        if let Some(caps) = chapter_line_re().captures(line) {
            chapters.push(DocumentChapter {
                line: i + 1,
                title: caps.get(1).map(|m| m.as_str()).unwrap_or("").to_string(),
            });
        }
    }
    chapters
}

/// Parse `[label](note:id)` links. `start` / `end` are UTF-16 code-unit offsets
/// into `markdown` (JS / Swift string indices), not UTF-8 byte offsets.
pub fn parse_note_links(markdown: &str) -> Vec<ParsedNoteLink> {
    let mut links = Vec::new();
    let mut offset = 0usize;
    for (i, line) in markdown.split('\n').enumerate() {
        let line_body = line.strip_suffix('\r').unwrap_or(line);
        let line_number = i + 1;
        for (note_id, label, start, end) in find_note_links_in_line(line_body) {
            // `find_note_links_in_line` returns UTF-8 byte indices within the line.
            let start_utf16 = offset + utf16_len(&line_body[..start]);
            let end_utf16 = offset + utf16_len(&line_body[..end]);
            links.push(ParsedNoteLink {
                note_id,
                label,
                line: line_number,
                start: start_utf16,
                end: end_utf16,
            });
        }
        offset += utf16_len(line) + 1;
    }
    links
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::edit_window::{slice_utf16, Utf16Range};

    #[test]
    fn parse_note_links_offsets_are_utf16_with_multibyte_prefix() {
        // Em dash is 3 UTF-8 bytes, 1 UTF-16 code unit — byte offsets would miss.
        let md = "— [1](note:n1) more";
        let links = parse_note_links(md);
        assert_eq!(links.len(), 1);
        let link = &links[0];
        assert_eq!(link.start, 2);
        assert_eq!(link.end, 14);
        assert_eq!(
            slice_utf16(
                md,
                Utf16Range {
                    location: link.start,
                    length: link.end - link.start,
                }
            ),
            "[1](note:n1)"
        );
    }
}
