import Foundation
import HexabatzCore

/// Display wrapper for inline note citations in visual/WYSIWYG mode
/// (parity with `apps/web/lib/notes` TipTap chrome; resolve/renumber via UniFFI).
enum NoteCitationStyle: String, Codable, CaseIterable, Identifiable, Sendable {
    case brackets
    case parentheses

    var id: String { rawValue }

    var displayName: String {
        switch self {
        case .brackets: "[1]"
        case .parentheses: "(1)"
        }
    }

    static let `default`: NoteCitationStyle = .brackets

    /// Tail of a note link: `](note:id)`.
    /// Labels are resolved by walking back to `[` (mirrors web TipTap `NOTE_LINK_RE_SOURCE`).
    static let noteLinkPattern =
        #"\]\(note:([a-zA-Z0-9_-]+)\)"#

    private static let noteLinkTail = try! NSRegularExpression(pattern: noteLinkPattern)

    /// One `[label](note:id)` occurrence resolved via tail match + bracket walk-back.
    struct NoteLinkMatch {
        let start: Int
        let end: Int
        let label: String
        let noteId: String
        let full: String
    }

    /// True when the character at `index` is preceded by an odd number of backslashes.
    static func isMarkdownEscaped(_ markdown: NSString, index: Int) -> Bool {
        var backslashes = 0
        var i = index - 1
        while i >= 0, markdown.character(at: i) == 92 /* \ */ {
            backslashes += 1
            i -= 1
        }
        return backslashes % 2 == 1
    }

    /// From the `]` of `](note:id)`, walk left to the opening `[` of the link label.
    static func findLabelStart(_ markdown: NSString, closeBracketIndex: Int) -> Int {
        var depth = 0
        var i = closeBracketIndex
        while i >= 0 {
            let ch = markdown.character(at: i)
            if ch == 93 /* ] */ || ch == 91 /* [ */ {
                if !isMarkdownEscaped(markdown, index: i) {
                    if ch == 93 {
                        depth += 1
                    } else {
                        depth -= 1
                        if depth == 0 { return i }
                    }
                }
            }
            i -= 1
        }
        return -1
    }

    /// Find all `[label](note:id)` links in linear time.
    static func findNoteLinks(in markdown: String) -> [NoteLinkMatch] {
        let ns = markdown as NSString
        let full = NSRange(location: 0, length: ns.length)
        let tails = noteLinkTail.matches(in: markdown, options: [], range: full)
        var matches: [NoteLinkMatch] = []
        for tail in tails {
            guard tail.numberOfRanges >= 2 else { continue }
            let closeIdx = tail.range.location
            let end = closeIdx + tail.range.length
            let openIdx = findLabelStart(ns, closeBracketIndex: closeIdx)
            guard openIdx >= 0 else { continue }
            let label = ns.substring(with: NSRange(location: openIdx + 1, length: closeIdx - openIdx - 1))
            let noteId = ns.substring(with: tail.range(at: 1))
            let fullMatch = ns.substring(with: NSRange(location: openIdx, length: end - openIdx))
            matches.append(
                NoteLinkMatch(
                    start: openIdx,
                    end: end,
                    label: label,
                    noteId: noteId,
                    full: fullMatch
                )
            )
        }
        return matches
    }

    /// Unescape markdown link-label escapes (`\[` → `[`, etc.).
    static func unescapeLabel(_ label: String) -> String {
        guard let regex = try? NSRegularExpression(pattern: #"\\([\\`\[\]()])"#) else {
            return label
        }
        let ns = label as NSString
        let full = NSRange(location: 0, length: ns.length)
        return regex.stringByReplacingMatches(
            in: label,
            options: [],
            range: full,
            withTemplate: "$1"
        )
    }

    /// Strip optional wrapper characters from a note link label.
    static func stripLabelWrapper(_ label: String) -> String {
        var trimmed = unescapeLabel(label).trimmingCharacters(in: .whitespacesAndNewlines)
        while trimmed.count >= 2,
              trimmed.first == "[" || trimmed.first == "(",
              trimmed.last == "]" || trimmed.last == ")"
        {
            trimmed = String(trimmed.dropFirst().dropLast())
                .trimmingCharacters(in: .whitespacesAndNewlines)
        }
        return trimmed
    }

    /// Parse a note link label to its 1-based display number.
    static func parseLabel(_ label: String) -> Int? {
        let stripped = stripLabelWrapper(label)
        guard let n = Int(stripped), n > 0 else { return nil }
        return n
    }

    /// Format a citation for visual display (includes wrapper characters).
    func formatDisplay(_ displayNumber: Int) -> String {
        switch self {
        case .brackets: "[\(displayNumber)]"
        case .parentheses: "(\(displayNumber))"
        }
    }

    /// Canonical wire-format label: bare number only.
    static func wireLabel(_ displayNumber: Int) -> String {
        String(displayNumber)
    }

    /// Normalize note link labels to bare numbers for markdown persistence.
    /// Strips decorative wrappers and escaped forms (`[[1]]`, `[(1)]`, `[\[1\]]`).
    static func normalizeLabels(in markdown: String) -> String {
        return ffiNormalizeNoteLinkLabels(markdown: markdown)
    }

    /// Mobile visual transform: parentheses uses `[(1)](note:id)` with outer brackets hidden.
    func applyMobileVisualLabels(to markdown: String) -> String {
        guard self == .parentheses else { return markdown }
        let matches = Self.findNoteLinks(in: markdown)
        guard !matches.isEmpty else { return markdown }

        let mutable = NSMutableString(string: markdown)
        for match in matches.reversed() {
            guard let displayNumber = Self.parseLabel(match.label) else { continue }
            let visualLabel = NoteCitationStyle.parentheses.formatDisplay(displayNumber)
            let replacement = "[\(visualLabel)](note:\(match.noteId))"
            mutable.replaceCharacters(
                in: NSRange(location: match.start, length: match.end - match.start),
                with: replacement
            )
        }
        return mutable as String
    }
}
