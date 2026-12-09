import Foundation
import HexabatzCore

/// Keystroke input rules for visual-mode markdown editing (web TipTap parity).
///
/// Operates on the plain markdown string + the pending `UITextView` edit — no UIKit —
/// so rules are unit-testable without a Simulator.
enum MarkdownInputRules {
    /// If `replacement` triggers a rule, returns the full post-edit text and caret.
    static func transform(
        text: String,
        range: NSRange,
        replacement: String
    ) -> (newText: String, newSelectedRange: NSRange)? {
        let clampedRange = MarkdownFormatting.clamped(range, in: text)
        switch replacement {
        case " ":
            return transformSpace(text: text, range: clampedRange)
        case "\n":
            return transformNewline(text: text, range: clampedRange)
        default:
            return nil
        }
    }

    // MARK: - Space

    private static func transformSpace(text: String, range: NSRange) -> (newText: String, newSelectedRange: NSRange)? {
        guard range.length == 0 else { return nil }
        let (lineStart, linePrefix) = linePrefix(before: range.location, in: text)
        guard lineStart + (linePrefix as NSString).length == range.location else { return nil }

        switch linePrefix {
        case "---":
            // Core rewrites column-0 `---` → `—`; append the typed space.
            let canonical = ffiCanonicalizeDialoguePrefix(text: linePrefix)
            let withSpace = canonical.hasSuffix(" ") ? canonical : canonical + " "
            return replacePrefix(
                in: text,
                prefixRange: NSRange(location: lineStart, length: (linePrefix as NSString).length),
                with: withSpace
            )
        case "—":
            // Em dash alone: ensure trailing space (canonicalize leaves `—` unchanged).
            return replacePrefix(
                in: text,
                prefixRange: NSRange(location: lineStart, length: (linePrefix as NSString).length),
                with: "— "
            )
        default:
            return nil
        }
    }

    // MARK: - Newline continuation

    private static func transformNewline(text: String, range: NSRange) -> (newText: String, newSelectedRange: NSRange)? {
        guard range.length == 0 else { return nil }
        let (_, lineContent) = lineContent(at: range.location, in: text)
        guard let continuation = continuationPrefix(for: lineContent) else { return nil }

        let ns = text as NSString
        let insertion = "\n" + continuation
        let newText = ns.replacingCharacters(in: range, with: insertion)
        let cursor = range.location + (insertion as NSString).length
        return (newText, MarkdownFormatting.clamped(NSRange(location: cursor, length: 0), in: newText))
    }

    private static func continuationPrefix(for lineContent: String) -> String? {
        if lineContent.hasPrefix("- ") {
            let body = String(lineContent.dropFirst(2)).trimmingCharacters(in: .whitespaces)
            return body.isEmpty ? nil : "- "
        }
        // Dialogue prefixes are not auto-continued on Enter — only explicit toolbar
        // or `---` / `—` + space input rules create dialogue lines (web parity).
        if let match = orderedListPrefix(in: lineContent) {
            let body = String((lineContent as NSString).substring(from: match.length))
                .trimmingCharacters(in: .whitespaces)
            return body.isEmpty ? nil : match.prefix
        }
        if lineContent.hasPrefix("> ") {
            let body = String(lineContent.dropFirst(2)).trimmingCharacters(in: .whitespaces)
            return body.isEmpty ? nil : "> "
        }
        return nil
    }

    // MARK: - Helpers

    private static func replacePrefix(
        in text: String,
        prefixRange: NSRange,
        with replacement: String
    ) -> (newText: String, newSelectedRange: NSRange) {
        let ns = text as NSString
        let newText = ns.replacingCharacters(in: prefixRange, with: replacement)
        let cursor = prefixRange.location + (replacement as NSString).length
        return (newText, MarkdownFormatting.clamped(NSRange(location: cursor, length: 0), in: newText))
    }

    private static func linePrefix(before location: Int, in text: String) -> (lineStart: Int, prefix: String) {
        let (lineStart, lineContent) = lineContent(at: location, in: text)
        let prefixLength = min(location - lineStart, (lineContent as NSString).length)
        let prefix = (lineContent as NSString).substring(to: prefixLength)
        return (lineStart, prefix)
    }

    private static func lineContent(at location: Int, in text: String) -> (lineStart: Int, content: String) {
        let ns = text as NSString
        let probe = min(max(0, location), ns.length)
        var lineStart = 0
        var lineEnd = 0
        var contentsEnd = 0
        ns.getLineStart(
            &lineStart,
            end: &lineEnd,
            contentsEnd: &contentsEnd,
            for: NSRange(location: probe, length: 0)
        )
        let contentLength = max(0, contentsEnd - lineStart)
        let content = ns.substring(with: NSRange(location: lineStart, length: contentLength))
        return (lineStart, content)
    }

    private struct OrderedListPrefix {
        let prefix: String
        let length: Int
    }

    private static let orderedListPattern = try! NSRegularExpression(pattern: #"^(\d+\.\s+)"#)

    private static func orderedListPrefix(in content: String) -> OrderedListPrefix? {
        let ns = content as NSString
        let range = NSRange(location: 0, length: ns.length)
        guard let match = orderedListPattern.firstMatch(in: content, range: range),
              match.numberOfRanges > 1
        else { return nil }
        let prefixRange = match.range(at: 1)
        return OrderedListPrefix(
            prefix: ns.substring(with: prefixRange),
            length: prefixRange.length
        )
    }
}
