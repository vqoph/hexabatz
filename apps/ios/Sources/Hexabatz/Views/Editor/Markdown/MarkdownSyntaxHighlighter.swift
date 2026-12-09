#if canImport(UIKit)
import UIKit

// MARK: - UIKit attribute mapping

/// Maps `MarkdownToken`s onto `NSAttributedString` attributes and applies them in place on a
/// text storage. Kept separate from `MarkdownSyntaxTokenizer` so token detection stays
/// UIKit-free and unit-testable without a Simulator.
///
/// Visual mode only: syntax markers are always collapsed (never revealed by caret/selection),
/// so the pass depends solely on the text and the theme. Content styles live in
/// `MarkdownSyntaxHighlighter+Content.swift`, the chapter chip in `+Chapter.swift`.
enum MarkdownSyntaxHighlighter {
    /// Visual-mode theming, mirrors the params `MarkdownTextEditor` already receives.
    struct Theme {
        let baseFont: UIFont
        let typography: DocumentTypography
        let textColor: UIColor
        let accentColor: UIColor
        let noteCitationStyle: NoteCitationStyle
        var chapterFill: UIColor = ChapterChipStyle.defaultFill
        var chapterBorder: UIColor = ChapterChipStyle.defaultBorder
        var chapterIconColor: UIColor = ChapterChipStyle.defaultIconColor
        var chapterControlsEnabled: Bool = true
    }

    /// Near-zero point size used with a clear color and zero expansion to collapse a marker to
    /// no horizontal advance while keeping it in the text (the string is never mutated).
    private static let zeroWidthFontSize: CGFloat = 0.01

    /// Re-applies markdown styling to `textStorage` over `range`: resets to baseline font/color,
    /// styles each token's content (bold/italic/heading size/quote dimming/link color), then
    /// styles markers — list/dialogue prefixes stay muted-but-visible; every other marker
    /// collapses to zero width.
    ///
    /// Safe to call repeatedly on overlapping ranges (idempotent, never mutates the string).
    static func applyHighlighting(
        to textStorage: NSMutableAttributedString,
        in range: NSRange,
        theme: Theme
    ) {
        guard range.location != NSNotFound else { return }
        let clamped = MarkdownFormatting.clamped(range, in: textStorage.string)
        guard clamped.length > 0 else { return }

        let tokens = MarkdownSyntaxTokenizer.tokenize(
            textStorage.string,
            in: clamped,
            noteCitationStyle: theme.noteCitationStyle
        )

        // `setAttributes` wipes find marks — snapshot and restore after the visual pass.
        let preservedFind = DocumentFindHighlight.preservedRanges(
            in: textStorage,
            intersecting: clamped
        )

        textStorage.beginEditing()
        textStorage.setAttributes([.font: theme.baseFont, .foregroundColor: theme.textColor], range: clamped)
        for token in tokens {
            applyContentStyle(token, textStorage: textStorage, theme: theme)
        }
        for token in tokens {
            styleMarkers(token, textStorage: textStorage, theme: theme)
        }
        if !preservedFind.isEmpty {
            DocumentFindHighlight.paint(preservedFind, onto: textStorage)
            let findSummary = preservedFind
                .prefix(3)
                .map { "\($0.range.location)+\($0.range.length)\($0.isActive ? "*" : "")" }
                .joined(separator: ",")
            DocumentFindLog.event(
                "highlighterRestore count=\(preservedFind.count) find=[\(findSummary)] pass=\(clamped.location)+\(clamped.length) storageLen=\(textStorage.length)"
            )
        }
        textStorage.endEditing()
    }

    /// List/dialogue prefixes stay muted-but-visible (collapsing them removes the only list cue
    /// and makes empty `- ` / `1. ` lines look blank). Every other marker collapses.
    private static func styleMarkers(
        _ token: MarkdownToken,
        textStorage: NSMutableAttributedString,
        theme: Theme
    ) {
        guard !token.markerRanges.isEmpty else { return }
        switch token.kind {
        case .bulletListItem, .orderedListItem, .dialogue:
            let muted = theme.textColor.withAlphaComponent(0.4)
            for marker in token.markerRanges where isValid(marker, in: textStorage) {
                textStorage.addAttribute(.font, value: theme.baseFont, range: marker)
                textStorage.addAttribute(.foregroundColor, value: muted, range: marker)
            }
        default:
            collapseMarkers(token.markerRanges, in: textStorage)
        }
    }

    /// The single marker-collapse strategy: clear color, near-zero font, no baseline shift and
    /// zero expansion — no visible fleck even beside baseline-shifted content (`^` / `~`,
    /// note-link URL tails).
    private static func collapseMarkers(
        _ markerRanges: [NSRange],
        in textStorage: NSMutableAttributedString
    ) {
        let zeroWidthFont = UIFont.systemFont(ofSize: zeroWidthFontSize)
        for marker in markerRanges where isValid(marker, in: textStorage) {
            textStorage.addAttribute(.font, value: zeroWidthFont, range: marker)
            textStorage.addAttribute(.foregroundColor, value: UIColor.clear, range: marker)
            textStorage.addAttribute(.baselineOffset, value: 0, range: marker)
            textStorage.addAttribute(.expansion, value: 0.0, range: marker)
        }
    }

    private static func isValid(_ marker: NSRange, in textStorage: NSAttributedString) -> Bool {
        marker.length > 0 && marker.location + marker.length <= textStorage.length
    }
}

#endif
