//! Renumber note link labels to match resolved display numbers.
//! Port of `packages/shared/src/notes/renumber-note-links.ts`.

use super::citation::{find_note_links_in_line, wire_note_link_label};
use super::resolve::{resolve_document_notes, DocumentNoteRecord};
use std::collections::HashMap;

/// Update `[N]` labels for cited note links to match resolved display numbers.
pub fn renumber_note_links(markdown: &str, records: &[DocumentNoteRecord]) -> String {
    let resolved = resolve_document_notes(markdown, records);
    let mut display_by_id: HashMap<String, u32> = HashMap::new();
    for note in &resolved.notes {
        if note.is_linked {
            if let Some(n) = note.display_number {
                display_by_id.insert(note.id.clone(), n);
            }
        }
    }
    if display_by_id.is_empty() {
        return markdown.to_string();
    }

    let mut out = String::new();
    for (line_idx, line) in markdown.split('\n').enumerate() {
        if line_idx > 0 {
            out.push('\n');
        }
        let mut cursor = 0usize;
        let links = find_note_links_in_line(line);
        if links.is_empty() {
            out.push_str(line);
            continue;
        }
        for (id, _label, start, end) in links {
            out.push_str(&line[cursor..start]);
            if let Some(display) = display_by_id.get(&id) {
                out.push_str(&format!(
                    "[{}](note:{})",
                    wire_note_link_label(*display),
                    id
                ));
            } else {
                out.push_str(&line[start..end]);
            }
            cursor = end;
        }
        out.push_str(&line[cursor..]);
    }
    out
}

/// Build note id → display number map for editor UI.
pub fn build_note_display_map(
    markdown: &str,
    records: &[DocumentNoteRecord],
) -> HashMap<String, u32> {
    let resolved = resolve_document_notes(markdown, records);
    let mut map = HashMap::new();
    for note in &resolved.notes {
        if note.is_linked {
            if let Some(n) = note.display_number {
                map.insert(note.id.clone(), n);
            }
        }
    }
    map
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn renumbers_to_display_order() {
        let md = "See [9](note:a) and [1](note:b).";
        let records = [
            DocumentNoteRecord {
                id: "a".into(),
                body: "A".into(),
                created_at: "2026-01-01T00:00:00Z".into(),
                updated_at: "2026-01-01T00:00:00Z".into(),
            },
            DocumentNoteRecord {
                id: "b".into(),
                body: "B".into(),
                created_at: "2026-01-01T00:00:00Z".into(),
                updated_at: "2026-01-01T00:00:00Z".into(),
            },
        ];
        let out = renumber_note_links(md, &records);
        assert_eq!(out, "See [1](note:a) and [2](note:b).");
    }
}
