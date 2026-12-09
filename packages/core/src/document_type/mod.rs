//! Document type capability matrix — runtime source of truth for web / API / iOS.
//!
//! Wire strings: `"plain" | "publication" | "poem"`.
//! Feature availability is owned here; TypeScript and Swift must call core
//! (WASM / UniFFI), not redefine the matrix.

/// Document type that controls markdown features, notes, chapters, and view modes.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum DocumentType {
    /// Basic markdown only — no notes, no chapters, scroll view only.
    Plain,
    /// Full features including chapters, notes, headings, pages view.
    Publication,
    /// Verse-focused — no headings/links/blockquotes; notes must be cited.
    Poem,
}

impl DocumentType {
    /// Parse a wire / API string (`"plain" | "publication" | "poem"`).
    pub fn parse(wire: &str) -> Option<Self> {
        match wire {
            "plain" => Some(Self::Plain),
            "publication" => Some(Self::Publication),
            "poem" => Some(Self::Poem),
            _ => None,
        }
    }

    /// Wire string for this type.
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Plain => "plain",
            Self::Publication => "publication",
            Self::Poem => "poem",
        }
    }
}

/// Unknown wire values fail closed (no capabilities).
fn parse_or_none(wire: &str) -> Option<DocumentType> {
    DocumentType::parse(wire)
}

/// Can this document have chapter markers? Only publication.
pub fn can_document_have_chapters(document_type: DocumentType) -> bool {
    matches!(document_type, DocumentType::Publication)
}

/// Can this document have cited footnotes? Plain cannot. Lore lives in Codex.
pub fn can_document_have_notes(document_type: DocumentType) -> bool {
    matches!(
        document_type,
        DocumentType::Publication | DocumentType::Poem
    )
}

/// Narrative Codex (fiches + relations). Publication only.
pub fn can_document_have_codex(document_type: DocumentType) -> bool {
    matches!(document_type, DocumentType::Publication)
}

/// Can this document have heading markdown (`# ## ###`)? Poems cannot.
pub fn can_document_have_headings(document_type: DocumentType) -> bool {
    !matches!(document_type, DocumentType::Poem)
}

/// Can this document have link markdown `[text](url)`? Poems cannot.
pub fn can_document_have_links(document_type: DocumentType) -> bool {
    !matches!(document_type, DocumentType::Poem)
}

/// Can this document have blockquote markdown (`>`)? Poems cannot.
pub fn can_document_have_blockquotes(document_type: DocumentType) -> bool {
    !matches!(document_type, DocumentType::Poem)
}

/// Can this document be viewed in pages mode? Plain is scroll-only.
pub fn can_document_have_pages_view(document_type: DocumentType) -> bool {
    !matches!(document_type, DocumentType::Plain)
}

/// Wire-string entry points (WASM / UniFFI). Unknown types → `false`.
pub fn can_document_have_chapters_str(document_type: &str) -> bool {
    parse_or_none(document_type).is_some_and(can_document_have_chapters)
}

pub fn can_document_have_notes_str(document_type: &str) -> bool {
    parse_or_none(document_type).is_some_and(can_document_have_notes)
}

pub fn can_document_have_codex_str(document_type: &str) -> bool {
    parse_or_none(document_type).is_some_and(can_document_have_codex)
}

pub fn can_document_have_headings_str(document_type: &str) -> bool {
    parse_or_none(document_type).is_some_and(can_document_have_headings)
}

pub fn can_document_have_links_str(document_type: &str) -> bool {
    parse_or_none(document_type).is_some_and(can_document_have_links)
}

pub fn can_document_have_blockquotes_str(document_type: &str) -> bool {
    parse_or_none(document_type).is_some_and(can_document_have_blockquotes)
}

pub fn can_document_have_pages_view_str(document_type: &str) -> bool {
    parse_or_none(document_type).is_some_and(can_document_have_pages_view)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_wire_strings() {
        for (wire, expected) in [
            ("plain", Some(DocumentType::Plain)),
            ("publication", Some(DocumentType::Publication)),
            ("poem", Some(DocumentType::Poem)),
            ("unknown", None),
            ("", None),
        ] {
            assert_eq!(DocumentType::parse(wire), expected);
            if let Some(t) = expected {
                assert_eq!(t.as_str(), wire);
            }
        }
    }

    /// Locks the capability matrix (must match product table).
    #[test]
    fn capability_matrix() {
        // columns: chapters, notes, codex, headings, links, blockquotes, pages
        let rows = [
            (DocumentType::Plain, [false, false, false, true, true, true, false]),
            (
                DocumentType::Publication,
                [true, true, true, true, true, true, true],
            ),
            (DocumentType::Poem, [false, true, false, false, false, false, true]),
        ];
        for (ty, [chapters, notes, codex, headings, links, blockquotes, pages]) in rows {
            assert_eq!(can_document_have_chapters(ty), chapters, "{ty:?} chapters");
            assert_eq!(can_document_have_notes(ty), notes, "{ty:?} notes");
            assert_eq!(can_document_have_codex(ty), codex, "{ty:?} codex");
            assert_eq!(can_document_have_headings(ty), headings, "{ty:?} headings");
            assert_eq!(can_document_have_links(ty), links, "{ty:?} links");
            assert_eq!(
                can_document_have_blockquotes(ty),
                blockquotes,
                "{ty:?} blockquotes"
            );
            assert_eq!(can_document_have_pages_view(ty), pages, "{ty:?} pages");
        }
    }

    #[test]
    fn unknown_wire_fails_closed() {
        assert!(!can_document_have_chapters_str("nope"));
        assert!(!can_document_have_notes_str("nope"));
        assert!(!can_document_have_pages_view_str("nope"));
    }
}
