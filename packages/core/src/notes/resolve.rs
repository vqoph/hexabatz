//! Resolve note scopes and display numbers for cited footnotes.

use super::parse::{parse_document_chapters, parse_note_links, DocumentChapter};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DocumentNoteRecord {
    pub id: String,
    pub body: String,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "lowercase")]
pub enum NoteScope {
    Document,
    Chapter {
        #[serde(rename = "chapterLine")]
        chapter_line: usize,
        #[serde(rename = "chapterTitle")]
        chapter_title: String,
    },
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ResolvedDocumentNote {
    pub id: String,
    pub body: String,
    pub created_at: String,
    pub updated_at: String,
    pub is_linked: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub display_number: Option<u32>,
    pub scope: NoteScope,
    pub link_lines: Vec<usize>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ResolvedNotesGroup {
    pub scope: NoteScope,
    pub cited: Vec<ResolvedDocumentNote>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ResolvedNotesResult {
    pub groups: Vec<ResolvedNotesGroup>,
    pub notes: Vec<ResolvedDocumentNote>,
}

fn scope_key(scope: &NoteScope) -> String {
    match scope {
        NoteScope::Document => "document".to_string(),
        NoteScope::Chapter { chapter_line, .. } => format!("chapter:{chapter_line}"),
    }
}

fn scope_for_line(line: usize, chapters: &[DocumentChapter]) -> NoteScope {
    let mut current = NoteScope::Document;
    for chapter in chapters {
        if chapter.line <= line {
            current = NoteScope::Chapter {
                chapter_line: chapter.line,
                chapter_title: chapter.title.clone(),
            };
        } else {
            break;
        }
    }
    current
}

/// Resolve note scopes and display numbers for cited footnotes.
pub fn resolve_document_notes(
    markdown: &str,
    records: &[DocumentNoteRecord],
) -> ResolvedNotesResult {
    let chapters = parse_document_chapters(markdown);
    let links = parse_note_links(markdown);

    let mut links_by_note: HashMap<String, Vec<usize>> = HashMap::new();
    for link in &links {
        links_by_note
            .entry(link.note_id.clone())
            .or_default()
            .push(link.line);
    }

    let mut resolved: Vec<ResolvedDocumentNote> = records
        .iter()
        .map(|record| {
            let mut link_lines = links_by_note
                .get(&record.id)
                .cloned()
                .unwrap_or_default();
            link_lines.sort_unstable();
            let is_linked = !link_lines.is_empty();
            let scope = if is_linked {
                scope_for_line(link_lines[0], &chapters)
            } else {
                NoteScope::Document
            };
            ResolvedDocumentNote {
                id: record.id.clone(),
                body: record.body.clone(),
                created_at: record.created_at.clone(),
                updated_at: record.updated_at.clone(),
                is_linked,
                display_number: None,
                scope,
                link_lines,
            }
        })
        .collect();

    let mut scope_order: Vec<NoteScope> = vec![NoteScope::Document];
    for chapter in &chapters {
        scope_order.push(NoteScope::Chapter {
            chapter_line: chapter.line,
            chapter_title: chapter.title.clone(),
        });
    }

    let mut cited_by_scope: HashMap<String, Vec<ResolvedDocumentNote>> = HashMap::new();
    for scope in &scope_order {
        cited_by_scope.insert(scope_key(scope), Vec::new());
    }

    for note in &resolved {
        if !note.is_linked {
            continue;
        }
        cited_by_scope
            .entry(scope_key(&note.scope))
            .or_default()
            .push(note.clone());
    }

    let mut groups: Vec<ResolvedNotesGroup> = Vec::new();
    for scope in &scope_order {
        let mut cited = cited_by_scope
            .remove(&scope_key(scope))
            .unwrap_or_default();
        if cited.is_empty() {
            continue;
        }
        cited.sort_by_key(|n| n.link_lines.first().copied().unwrap_or(0));
        for (index, note) in cited.iter_mut().enumerate() {
            note.display_number = Some((index + 1) as u32);
            if let Some(orig) = resolved.iter_mut().find(|n| n.id == note.id) {
                orig.display_number = note.display_number;
                orig.scope = note.scope.clone();
            }
        }

        groups.push(ResolvedNotesGroup {
            scope: scope.clone(),
            cited,
        });
    }

    ResolvedNotesResult {
        groups,
        notes: resolved,
    }
}

pub fn find_resolved_note<'a>(
    result: &'a ResolvedNotesResult,
    id: &str,
) -> Option<&'a ResolvedDocumentNote> {
    result.notes.iter().find(|n| n.id == id)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn resolves_simple_doc() {
        let md = "See [2](note:note-a) here.";
        let records = [DocumentNoteRecord {
            id: "note-a".into(),
            body: "Simple.".into(),
            created_at: "2026-01-01T00:00:00Z".into(),
            updated_at: "2026-01-01T00:00:00Z".into(),
        }];
        let resolved = resolve_document_notes(md, &records);
        assert_eq!(resolved.notes[0].display_number, Some(1));
        assert!(resolved.notes[0].is_linked);
        assert_eq!(resolved.groups.len(), 1);
        assert_eq!(resolved.groups[0].cited.len(), 1);
    }

    #[test]
    fn unlinked_notes_are_not_grouped() {
        let md = "No citations.";
        let records = [DocumentNoteRecord {
            id: "not-cited".into(),
            body: "Should not appear in groups.".into(),
            created_at: "2026-01-01T00:00:00Z".into(),
            updated_at: "2026-01-01T00:00:00Z".into(),
        }];
        let resolved = resolve_document_notes(md, &records);
        assert!(!resolved.notes[0].is_linked);
        assert!(resolved.groups.is_empty());
    }
}
