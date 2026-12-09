import Foundation

// MARK: - Tokens (pure Foundation — no UIKit dependency)

/// Markdown constructs recognized by `MarkdownSyntaxTokenizer`. Mirrors the subset documented
/// in `docs/editor/markdown-subset.md`.
///
/// Highlight-only detection: wire normalize / emitters stay in hexabatz-core
/// (`CanonicalMarkdown` / UniFFI). Pandoc / dialogue delimitations use UniFFI matchers —
/// this tokenizer must not rewrite the string.
enum MarkdownTokenKind: Equatable {
    case heading(level: Int)
    case bulletListItem
    case orderedListItem
    case dialogue
    case blockquote
    case bold
    case italic
    case link
    case noteLink(noteId: String)
    case chapterMarker
    /// Pandoc `^text^` (highlight only).
    case superscript
    /// Pandoc `~text~` after `~~strike~~` (highlight only).
    case `subscript`
    /// Pandoc / GFM `~~text~~` (highlight only).
    case strikethrough
    /// Pandoc `[text]{.smallcaps}` (highlight only).
    case smallcaps
    /// Pandoc `[text]{.underline}` (highlight only).
    case underline
    /// Pandoc `$…$` (highlight only).
    case inlineMath
    /// Pandoc `$$…$$` (highlight only; may span lines).
    case displayMath
    /// Pandoc `[@key]` / `[@key, p. 42]` — not a note link (highlight only).
    case citation(key: String)
}

/// A single recognized markdown token within some text.
///
/// - `range`: the token's full extent (markers + content).
/// - `markerRanges`: syntax punctuation to collapse (e.g. `**`, `# `, `[`/`](url)`). Zero or more.
/// - `contentRange`: the human-readable payload to style normally (bold/italic font, heading
///   size, link color, quote dimming...). May be zero-length for marker-only tokens.
struct MarkdownToken: Equatable {
    let kind: MarkdownTokenKind
    let range: NSRange
    let markerRanges: [NSRange]
    let contentRange: NSRange
}

// MARK: - Range helpers shared by the tokenizer files

extension NSRange {
    /// Clamps this range into `0...length` (UTF-16 units). `NSNotFound` locations collapse to
    /// an empty range at 0. Unlike `MarkdownFormatting.clamped`, no composed-character snapping.
    func clamped(toLength length: Int) -> NSRange {
        guard location != NSNotFound else { return NSRange(location: 0, length: 0) }
        let start = max(0, min(location, length))
        let end = max(start, min(location + max(self.length, 0), length))
        return NSRange(location: start, length: end - start)
    }

    /// The (non-empty) marker slices of `self` surrounding `content`, which must be fully
    /// contained in `self`, e.g. `[` before and `](url)` after a link label.
    func markerSlices(around content: NSRange) -> [NSRange] {
        let leading = NSRange(location: location, length: content.location - location)
        let trailingStart = content.location + content.length
        let trailing = NSRange(location: trailingStart, length: (location + length) - trailingStart)
        return [leading, trailing].filter { $0.length > 0 }
    }

    /// Shifts the range by `delta` UTF-16 units (line-local → text-absolute).
    func shifted(by delta: Int) -> NSRange {
        NSRange(location: location + delta, length: length)
    }
}
