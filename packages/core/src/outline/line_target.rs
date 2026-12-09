//! Map a 1-based markdown line to the editor node it renders as.
//!
//! The editor addresses outline targets by ordinal (Nth chapter marker, Nth heading) or by
//! note id — never by markdown line — so hosts need the kind and rank, not the line.

use super::atx_heading_re;
use crate::markdown_subset::chapter_line_re;
use crate::notes::find_note_links_in_line;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum OutlineLineTarget {
    /// `index` = number of chapter marker lines before this one.
    ChapterMarker { index: usize },
    /// First note link on the line; hosts look up the node carrying `note:<id>`.
    NoteLink {
        #[serde(rename = "noteId")]
        note_id: String,
    },
    /// ATX H1–H6 (same lines as the outline; the editor parses every level into a `heading`
    /// node); `index` = number of such headings before this one.
    Heading { index: usize },
}

/// Resolve `line` (1-based) to the editor node kind and rank. `None` for lines the editor
/// does not expose as an outline target (plain text, out of range).
pub fn resolve_outline_line_target(markdown: &str, line: usize) -> Option<OutlineLineTarget> {
    if line == 0 {
        return None;
    }
    let lines: Vec<&str> = markdown
        .split('\n')
        .map(|l| l.strip_suffix('\r').unwrap_or(l))
        .collect();
    let target = *lines.get(line - 1)?;
    let before = &lines[..line - 1];

    if chapter_line_re().is_match(target) {
        let index = before
            .iter()
            .filter(|l| chapter_line_re().is_match(l))
            .count();
        return Some(OutlineLineTarget::ChapterMarker { index });
    }

    if let Some((note_id, ..)) = find_note_links_in_line(target).into_iter().next() {
        return Some(OutlineLineTarget::NoteLink { note_id });
    }

    if atx_heading_re().is_match(target) {
        let index = before
            .iter()
            .filter(|l| atx_heading_re().is_match(l))
            .count();
        return Some(OutlineLineTarget::Heading { index });
    }

    None
}

#[cfg(test)]
mod tests {
    use super::*;

    const DOC: &str = "<!-- section: chapter title=\"One\" -->\n\n# First\n\nBody.\n\n\
<!-- section: chapter title=\"Two\" -->\n\n## Second\n\nSee [1](note:n1).\n";

    #[test]
    fn chapter_marker_index_counts_previous_markers() {
        assert_eq!(
            resolve_outline_line_target(DOC, 1),
            Some(OutlineLineTarget::ChapterMarker { index: 0 })
        );
        assert_eq!(
            resolve_outline_line_target(DOC, 7),
            Some(OutlineLineTarget::ChapterMarker { index: 1 })
        );
    }

    #[test]
    fn heading_index_counts_previous_headings() {
        assert_eq!(
            resolve_outline_line_target(DOC, 3),
            Some(OutlineLineTarget::Heading { index: 0 })
        );
        assert_eq!(
            resolve_outline_line_target(DOC, 9),
            Some(OutlineLineTarget::Heading { index: 1 })
        );
    }

    #[test]
    fn note_link_returns_first_note_id_on_line() {
        assert_eq!(
            resolve_outline_line_target(DOC, 11),
            Some(OutlineLineTarget::NoteLink {
                note_id: "n1".into()
            })
        );
    }

    #[test]
    fn deep_headings_are_targets_and_counted() {
        let md = "# A\n\n#### Deep\n\n## B\n";
        assert_eq!(
            resolve_outline_line_target(md, 3),
            Some(OutlineLineTarget::Heading { index: 1 })
        );
        assert_eq!(
            resolve_outline_line_target(md, 5),
            Some(OutlineLineTarget::Heading { index: 2 })
        );
    }

    #[test]
    fn targets_match_every_outline_entry() {
        let md = "<!-- section: chapter title=\"One\" -->\n\n# A\n\n###### F\n\n<!-- section: chapter title=\"Two\" -->\n\n## B\n";
        for entry in super::super::parse_document_outline(md).headings {
            assert!(
                resolve_outline_line_target(md, entry.line).is_some(),
                "outline line {} has no target",
                entry.line
            );
        }
    }

    #[test]
    fn plain_and_out_of_range_lines_are_none() {
        assert_eq!(resolve_outline_line_target(DOC, 5), None);
        assert_eq!(resolve_outline_line_target(DOC, 0), None);
        assert_eq!(resolve_outline_line_target(DOC, 999), None);
    }

    #[test]
    fn handles_crlf() {
        let md = "# A\r\n\r\n## B\r\n";
        assert_eq!(
            resolve_outline_line_target(md, 3),
            Some(OutlineLineTarget::Heading { index: 1 })
        );
    }

    #[test]
    fn json_shape_is_camel_case_tagged() {
        let json = serde_json::to_string(&OutlineLineTarget::NoteLink {
            note_id: "n1".into(),
        })
        .unwrap();
        assert_eq!(json, r#"{"kind":"noteLink","noteId":"n1"}"#);
        let json = serde_json::to_string(&OutlineLineTarget::ChapterMarker { index: 2 }).unwrap();
        assert_eq!(json, r#"{"kind":"chapterMarker","index":2}"#);
    }
}
