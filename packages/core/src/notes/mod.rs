//! Notes resolve / renumber / citation helpers.
//! Port of `packages/shared/src/notes/` — resolve + parse + wire labels.
//! Visual citation wrappers (brackets UI) stay optional; wire format is bare digits.

mod citation;
mod parse;
mod renumber;
mod resolve;

pub use citation::{
    format_note_citation_display, normalize_note_link_labels, parse_note_link_label,
    wire_note_link_label, NoteCitationStyle,
};
pub(crate) use citation::find_note_links_in_line;
pub use parse::{parse_document_chapters, parse_note_links, DocumentChapter, ParsedNoteLink};
pub use renumber::{build_note_display_map, renumber_note_links};
pub use resolve::{
    find_resolved_note, resolve_document_notes, DocumentNoteRecord, NoteScope,
    ResolvedDocumentNote, ResolvedNotesGroup, ResolvedNotesResult,
};

/// Resolve notes from markdown + records JSON → result JSON.
pub fn resolve_document_notes_json(markdown: &str, records_json: &str) -> String {
    let records: Vec<DocumentNoteRecord> =
        serde_json::from_str(records_json).unwrap_or_default();
    let result = resolve_document_notes(markdown, &records);
    serde_json::to_string(&result).unwrap_or_else(|_| {
        r#"{"groups":[],"notes":[]}"#.into()
    })
}

/// Renumber note links; records as JSON array.
pub fn renumber_note_links_json(markdown: &str, records_json: &str) -> String {
    let records: Vec<DocumentNoteRecord> =
        serde_json::from_str(records_json).unwrap_or_default();
    renumber_note_links(markdown, &records)
}
