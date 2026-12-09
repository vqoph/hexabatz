import Foundation
import HexabatzCore

enum ParseDocumentChapters {
    /// Extract explicit chapter section markers from markdown.
    /// ATX headings are not treated as chapters for note scoping.
    static func parse(_ markdown: String) -> [DocumentChapter] {
        let raw = ffiParseDocumentChaptersJson(markdown: markdown)
        guard let data = raw.data(using: .utf8),
              let items = try? JSONSerialization.jsonObject(with: data) as? [[String: Any]]
        else {
            return []
        }
        return items.compactMap { item in
            guard let line = item["line"] as? Int,
                  let title = item["title"] as? String
            else { return nil }
            return DocumentChapter(line: line, title: title)
        }
    }
}
