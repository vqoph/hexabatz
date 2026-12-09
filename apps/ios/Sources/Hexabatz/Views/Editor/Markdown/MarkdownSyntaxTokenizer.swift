import Foundation
import HexabatzCore

/// Detects markdown syntax ranges in a string. Pure Foundation: no UIKit, no rendering — keeps
/// the detection logic unit-testable without a Simulator. See `MarkdownSyntaxHighlighter` for the
/// UIKit attribute-mapping half. Token types live in `MarkdownToken.swift`, inline spans in
/// `MarkdownInlineTokenizer.swift`, and the UniFFI Pandoc bridge in `CoreMatchBridge.swift`.
enum MarkdownSyntaxTokenizer {
    /// Tokenizes `text` within `searchRange` only (callers scope this to the edited paragraph
    /// for bounded cost — see `MarkdownTextEditor`). Line-oriented tokens
    /// (heading/list/quote/chapter) are detected per line; inline spans (bold/italic/link,
    /// including `note:` citations and Pandoc highlight marks) are detected within each line.
    /// Display math `$$…$$` is detected across lines first so `^` / `~` inside TeX are not
    /// mistaken for superscript / subscript.
    static func tokenize(
        _ text: String,
        in searchRange: NSRange,
        noteCitationStyle: NoteCitationStyle = .default
    ) -> [MarkdownToken] {
        let ns = text as NSString
        let range = searchRange.clamped(toLength: ns.length)
        guard range.length > 0 else { return [] }

        var tokens: [MarkdownToken] = []
        var claimed: [NSRange] = []

        // Multi-line display math before per-line walks (Pandoc `$$…$$` via UniFFI).
        CoreMatchBridge.enumerateDisplayMath(in: ns, range: range) { matchRange, contentRange in
            claimed.append(matchRange)
            tokens.append(MarkdownToken(
                kind: .displayMath,
                range: matchRange,
                markerRanges: [
                    NSRange(location: matchRange.location, length: 2),
                    NSRange(location: matchRange.location + matchRange.length - 2, length: 2)
                ],
                contentRange: contentRange
            ))
        }

        ns.enumerateSubstrings(in: range, options: [.byLines]) { line, substringRange, _, _ in
            guard let line, !line.isEmpty else { return }
            tokens.append(contentsOf: tokenizeLine(
                line,
                lineOffset: substringRange.location,
                noteCitationStyle: noteCitationStyle,
                claimed: &claimed
            ))
        }

        return tokens
    }

    // MARK: Per-line detection

    private static func tokenizeLine(
        _ line: String,
        lineOffset: Int,
        noteCitationStyle: NoteCitationStyle,
        claimed: inout [NSRange]
    ) -> [MarkdownToken] {
        let ns = line as NSString
        let full = NSRange(location: 0, length: ns.length)
        let absoluteFull = full.shifted(by: lineOffset)

        // Skip lines fully covered by a multi-line display-math claim.
        if claimed.contains(where: { NSIntersectionRange($0, absoluteFull).length == absoluteFull.length && absoluteFull.length > 0 }) {
            return []
        }

        // Chapter HTML comment markers occupy the whole line exclusively.
        if let token = chapterToken(in: line, full: full, lineOffset: lineOffset) {
            return [token]
        }

        var tokens: [MarkdownToken] = []

        // Block-level line prefix — mutually exclusive (a line is at most one of these).
        if let token = blockToken(in: line, full: full, lineOffset: lineOffset) {
            tokens.append(token)
        }

        // Inline spans can co-occur with (and nest inside) the block-level token above.
        tokens.append(contentsOf: MarkdownInlineTokenizer.tokens(
            in: line,
            lineOffset: lineOffset,
            noteCitationStyle: noteCitationStyle,
            claimed: &claimed
        ))

        return tokens
    }

    private static func chapterToken(in line: String, full: NSRange, lineOffset: Int) -> MarkdownToken? {
        // Detection and title come from core; only the title's UTF-16 range is located here.
        // `title="` first occurs right before the title (the marker prefix contains none).
        guard let title = ChapterMarkerMarkdown.chapterTitle(from: line) else { return nil }
        let ns = line as NSString
        let opening = ns.range(of: "title=\"")
        guard opening.location != NSNotFound else { return nil }
        let titleRange = NSRange(location: opening.location + opening.length, length: (title as NSString).length)
        return MarkdownToken(
            kind: .chapterMarker,
            range: full.shifted(by: lineOffset),
            markerRanges: full.markerSlices(around: titleRange).map { $0.shifted(by: lineOffset) },
            contentRange: titleRange.shifted(by: lineOffset)
        )
    }

    /// Heading / ordered list / dialogue / bullet list / blockquote, checked in this order.
    private static func blockToken(in line: String, full: NSRange, lineOffset: Int) -> MarkdownToken? {
        let ns = line as NSString
        let lineRange = full.shifted(by: lineOffset)

        if let match = headingPattern.firstMatch(in: line, range: full), match.numberOfRanges > 3 {
            let hashes = match.range(at: 1)
            let whitespace = match.range(at: 2)
            let content = match.range(at: 3)
            let markerRange = NSRange(location: hashes.location, length: (whitespace.location + whitespace.length) - hashes.location)
            return MarkdownToken(
                kind: .heading(level: hashes.length),
                range: lineRange,
                markerRanges: [markerRange.shifted(by: lineOffset)],
                contentRange: content.shifted(by: lineOffset)
            )
        }
        if let token = prefixedLineToken(.orderedListItem, orderedListPattern, line: line, full: full, lineOffset: lineOffset) {
            return token
        }
        if ffiIsDialogueLine(line: line) {
            let content = ffiStripDialoguePrefix(text: line)
            let contentLen = (content as NSString).length
            let contentLoc: Int
            if content.isEmpty {
                contentLoc = ns.length
            } else if line.hasSuffix(content) {
                contentLoc = ns.length - contentLen
            } else {
                contentLoc = max(0, ns.length - contentLen)
            }
            return MarkdownToken(
                kind: .dialogue,
                range: lineRange,
                markerRanges: [NSRange(location: 0, length: contentLoc).shifted(by: lineOffset)],
                contentRange: NSRange(location: contentLoc, length: contentLen).shifted(by: lineOffset)
            )
        }
        if let token = prefixedLineToken(.bulletListItem, bulletListPattern, line: line, full: full, lineOffset: lineOffset) {
            return token
        }
        return prefixedLineToken(.blockquote, blockquotePattern, line: line, full: full, lineOffset: lineOffset)
    }

    /// Whole-line token for patterns shaped `^(prefix)(content)$`: group 1 is the marker,
    /// group 2 the content.
    private static func prefixedLineToken(
        _ kind: MarkdownTokenKind,
        _ pattern: NSRegularExpression,
        line: String,
        full: NSRange,
        lineOffset: Int
    ) -> MarkdownToken? {
        guard let match = pattern.firstMatch(in: line, range: full), match.numberOfRanges > 2 else {
            return nil
        }
        return MarkdownToken(
            kind: kind,
            range: full.shifted(by: lineOffset),
            markerRanges: [match.range(at: 1).shifted(by: lineOffset)],
            contentRange: match.range(at: 2).shifted(by: lineOffset)
        )
    }

    // MARK: Patterns (line-level; Pandoc / dialogue matchers live in core)

    private static let headingPattern = try! NSRegularExpression(pattern: #"^(#{1,3})(\s+)(.*)$"#)
    private static let orderedListPattern = try! NSRegularExpression(pattern: #"^(\d+\.\s+)(.*)$"#)
    private static let bulletListPattern = try! NSRegularExpression(pattern: #"^(-\s+)(.*)$"#)
    private static let blockquotePattern = try! NSRegularExpression(pattern: #"^(>\s?)(.*)$"#)
}
