import Foundation
import HexabatzCore

/// Canonical helpers for the shared markdown subset ([`docs/editor/markdown-subset.md`]).
/// Normalize + emitters via hexabatz-core UniFFI.
///
/// Pandoc match/emit for the editor toolbar and highlighter go through UniFFI
/// (`ffiMatch*` / `ffiEmit*` in MarkdownSyntaxTokenizer / MarkdownFormatting).
enum CanonicalMarkdown {
    /// Light cleanup toward the shared subset contract.
    static func normalize(_ markdown: String) -> String {
        return ffiNormalizeCanonicalMarkdown(markdown: markdown)
    }

    /// Escapes a chapter title for the canonical `title="…"` attribute (trim + `"` → `'`).
    static func escapeChapterMarkerTitle(_ title: String) -> String {
        return ffiEscapeChapterMarkerTitle(title: title)
    }

    static func chapterMarker(title: String) -> String {
        return ffiChapterMarker(title: title)
    }

    /// Inline note citation `[N](note:id)`. Sidecar note creation is wired in Wave 2.
    static func insertNoteLink(id: String, displayNumber: Int) -> String {
        return ffiInsertNoteLink(id: id, displayNumber: UInt32(displayNumber))
    }

    static func linkMarkdown(label: String, url: URL) -> String {
        return ffiLinkMarkdown(label: label, url: url.absoluteString)
    }
}
