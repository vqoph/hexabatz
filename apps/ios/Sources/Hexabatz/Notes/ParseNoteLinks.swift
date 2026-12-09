import Foundation
import HexabatzCore

enum ParseNoteLinks {
    /// Extract all `note:` links from markdown with their 1-based line numbers.
    static func parse(_ markdown: String) -> [ParsedNoteLink] {
        let raw = ffiParseNoteLinksJson(markdown: markdown)
        guard let data = raw.data(using: .utf8),
              let items = try? JSONSerialization.jsonObject(with: data) as? [[String: Any]]
        else {
            return []
        }
        return items.compactMap { item in
            guard let noteId = item["noteId"] as? String,
                  let line = item["line"] as? Int,
                  let label = item["label"] as? String,
                  let start = item["start"] as? Int,
                  let end = item["end"] as? Int
            else { return nil }
            return ParsedNoteLink(
                noteId: noteId,
                line: line,
                label: label,
                start: start,
                end: end
            )
        }
    }

    /// Returns the note id when `characterIndex` falls inside a `[N](note:id)` citation.
    static func noteId(at characterIndex: Int, in markdown: String) -> String? {
        guard characterIndex >= 0 else { return nil }
        for link in parse(markdown) where characterIndex >= link.start && characterIndex < link.end {
            return link.noteId
        }
        return nil
    }
}
