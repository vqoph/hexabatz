import Foundation
import HexabatzCore

// MARK: - Spec table

/// Declarative description of one inline span type that follows the generic
/// "match → claim → emit token" flow (everything except citations and links).
private struct InlineSpanSpec: Sendable {
    enum Matcher: Sendable {
        /// Pandoc span located via `ffiPandocInlineStart(kind:)` + a core prefix matcher.
        case core(ffiKind: String, matchJson: @Sendable (String) -> String)
        /// Host regex; capture group 1 is the content.
        case regex(NSRegularExpression)
    }

    enum Markers: Sendable {
        /// Opening and closing markers of the same fixed UTF-16 length (`**`, `^`, `$`, ...).
        case symmetric(Int)
        /// Everything in the match outside the content (`[` + `]{.smallcaps}`).
        case aroundContent
    }

    let kind: MarkdownTokenKind
    let matcher: Matcher
    let markers: Markers
}

/// One step of the inline pass. Steps run in this exact order; each claims the ranges it matches
/// so later steps skip overlapping text (first claim wins).
private enum InlineStage: Sendable {
    case span(InlineSpanSpec)
    case citation
    case link
}

/// Inline span detection (bold / italic / links / Pandoc marks) within a single line.
enum MarkdownInlineTokenizer {
    /// Pandoc-compatible detection order. Inline math precedes `^` / `~` so TeX exponents are not
    /// mistaken for marks; bracketed spans precede generic links / citations; strikethrough
    /// (`~~`) precedes subscript (`~`).
    private static let stages: [InlineStage] = [
        core(.inlineMath, "mathInline", ffiMatchMathInlinePrefixJson, .symmetric(1)),
        core(.smallcaps, "smallcaps", ffiMatchSmallcapsPrefixJson, .aroundContent),
        core(.underline, "underline", ffiMatchUnderlineSpanPrefixJson, .aroundContent),
        .citation,
        regex(.bold, boldPattern, .symmetric(2)),
        .link,
        core(.strikethrough, "strikethrough", ffiMatchStrikethroughPrefixJson, .symmetric(2)),
        core(.superscript, "superscript", ffiMatchSuperscriptPrefixJson, .symmetric(1)),
        core(.subscript, "subscript", ffiMatchSubscriptPrefixJson, .symmetric(1)),
        regex(.italic, italicAsteriskPattern, .symmetric(1)),
        regex(.italic, italicUnderscorePattern, .symmetric(1)),
    ]

    private static func core(
        _ kind: MarkdownTokenKind,
        _ ffiKind: String,
        _ matchJson: @escaping @Sendable (String) -> String,
        _ markers: InlineSpanSpec.Markers
    ) -> InlineStage {
        .span(InlineSpanSpec(
            kind: kind,
            matcher: .core(ffiKind: ffiKind, matchJson: matchJson),
            markers: markers
        ))
    }

    private static func regex(
        _ kind: MarkdownTokenKind,
        _ pattern: NSRegularExpression,
        _ markers: InlineSpanSpec.Markers
    ) -> InlineStage {
        .span(InlineSpanSpec(kind: kind, matcher: .regex(pattern), markers: markers))
    }

    // Bold / italic remain host regex until core exports matchers for them.
    private static let boldPattern = try! NSRegularExpression(pattern: #"\*\*(.+?)\*\*"#)
    private static let italicAsteriskPattern = try! NSRegularExpression(pattern: #"(?<!\*)\*([^*\n]+?)\*(?!\*)"#)
    private static let italicUnderscorePattern = try! NSRegularExpression(pattern: #"(?<!_)_([^_\n]+?)_(?!_)"#)
    // Note citations `[N](note:id)` are tokenized as `.noteLink`; other links use `.link`.
    private static let linkPattern = try! NSRegularExpression(pattern: #"\[([^\]\n]+)\]\(([^)\n]+)\)"#)

    /// Tokenizes the inline spans of `line` (located at `lineOffset` in the full text).
    /// `claimed` holds absolute ranges already taken (e.g. display math) and is extended with
    /// every span claimed here.
    static func tokens(
        in line: String,
        lineOffset: Int,
        noteCitationStyle: NoteCitationStyle,
        claimed: inout [NSRange]
    ) -> [MarkdownToken] {
        var scan = InlineScan(
            line: line,
            lineOffset: lineOffset,
            noteCitationStyle: noteCitationStyle,
            claimed: claimed
        )
        for stage in stages {
            switch stage {
            case .span(let spec): scan.apply(spec)
            case .citation: scan.applyCitations()
            case .link: scan.applyLinks(pattern: linkPattern)
            }
        }
        claimed = scan.claimed
        return scan.tokens
    }
}

// MARK: - Per-line scan state

/// Mutable state of one inline pass over a line. Ranges handed to `isClaimed` / `emit` / `claim`
/// are line-local; `claimed` and the emitted tokens are text-absolute.
struct InlineScan {
    let line: String
    let ns: NSString
    let full: NSRange
    let lineOffset: Int
    let noteCitationStyle: NoteCitationStyle
    var claimed: [NSRange]
    var tokens: [MarkdownToken] = []

    init(line: String, lineOffset: Int, noteCitationStyle: NoteCitationStyle, claimed: [NSRange]) {
        self.line = line
        self.ns = line as NSString
        self.full = NSRange(location: 0, length: ns.length)
        self.lineOffset = lineOffset
        self.noteCitationStyle = noteCitationStyle
        self.claimed = claimed
    }

    func isClaimed(_ range: NSRange) -> Bool {
        let absolute = range.shifted(by: lineOffset)
        return claimed.contains { NSIntersectionRange($0, absolute).length > 0 }
    }

    mutating func claim(_ range: NSRange) {
        claimed.append(range.shifted(by: lineOffset))
    }

    mutating func append(
        _ kind: MarkdownTokenKind,
        range: NSRange,
        markers: [NSRange],
        content: NSRange
    ) {
        tokens.append(MarkdownToken(
            kind: kind,
            range: range.shifted(by: lineOffset),
            markerRanges: markers.map { $0.shifted(by: lineOffset) },
            contentRange: content.shifted(by: lineOffset)
        ))
    }

    /// Claims `matchRange` and emits the token described by `spec`.
    private mutating func emit(_ spec: InlineSpanSpec, matchRange: NSRange, content: NSRange) {
        claim(matchRange)
        let markers: [NSRange]
        switch spec.markers {
        case .symmetric(let length):
            markers = [
                NSRange(location: matchRange.location, length: length),
                NSRange(location: matchRange.location + matchRange.length - length, length: length)
            ]
        case .aroundContent:
            markers = matchRange.markerSlices(around: content)
        }
        append(spec.kind, range: matchRange, markers: markers, content: content)
    }

    // MARK: Generic spans

    fileprivate mutating func apply(_ spec: InlineSpanSpec) {
        switch spec.matcher {
        case .core(let ffiKind, let matchJson):
            let ns = self.ns
            CoreMatchBridge.forEachDelimitedMatch(
                in: ns,
                kind: ffiKind,
                matchJson: matchJson
            ) { match, matchRange in
                guard !isClaimed(matchRange) else { return }
                guard let content = CoreMatchBridge.contentRange(of: match, in: matchRange) else { return }
                emit(spec, matchRange: matchRange, content: content)
            }
        case .regex(let regex):
            for match in regex.matches(in: line, options: [], range: full) {
                guard match.numberOfRanges > 1 else { continue }
                let matchRange = match.range(at: 0)
                guard !isClaimed(matchRange) else { continue }
                emit(spec, matchRange: matchRange, content: match.range(at: 1))
            }
        }
    }

    // MARK: Citations

    /// Pandoc citations `[@key]` — distinct from `[N](note:id)`.
    mutating func applyCitations() {
        let ns = self.ns
        CoreMatchBridge.forEachCitationMatch(in: ns) { match, matchRange in
            guard !isClaimed(matchRange) else { return }
            let keyLength = (match.key as NSString).length
            claim(matchRange)
            append(
                .citation(key: match.key),
                range: matchRange,
                markers: [
                    NSRange(location: matchRange.location, length: 2), // [@
                    NSRange(location: matchRange.location + matchRange.length - 1, length: 1) // ]
                ],
                content: NSRange(location: matchRange.location + 2, length: keyLength)
            )
        }
    }
}
