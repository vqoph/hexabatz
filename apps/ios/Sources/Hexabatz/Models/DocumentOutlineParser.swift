import Foundation
import HexabatzCore

/// Outline parse via hexabatz-core UniFFI. `normalizeLines` stays local (string chrome).
enum DocumentOutlineParser {
    /// Normalizes line endings and splits into lines (preserving empty lines).
    static func normalizeLines(_ markdown: String) -> [String] {
        markdown
            .replacingOccurrences(of: "\r\n", with: "\n")
            .replacingOccurrences(of: "\r", with: "\n")
            .split(separator: "\n", omittingEmptySubsequences: false)
            .map(String.init)
    }

    /// Parse ATX headings and section chapter markers from markdown.
    static func parse(_ markdown: String) -> DocumentOutline {
        let raw = ffiParseOutlineJson(markdown: markdown)
        guard let data = raw.data(using: .utf8),
              let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let headingsRaw = obj["headings"] as? [[String: Any]]
        else {
            return DocumentOutline(headings: [])
        }
        let headings: [OutlineHeading] = headingsRaw.compactMap { item in
            guard let typeRaw = item["type"] as? String,
                  let level = item["level"] as? Int,
                  let title = item["title"] as? String,
                  let line = item["line"] as? Int
            else { return nil }
            let type: OutlineNodeType = typeRaw == "section" ? .section : .heading
            return OutlineHeading(type: type, level: level, title: title, line: line)
        }
        return DocumentOutline(headings: headings)
    }
}
