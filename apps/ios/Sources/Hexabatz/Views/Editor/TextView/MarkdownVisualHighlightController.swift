import UIKit

/// Applies incremental or full `MarkdownSyntaxHighlighter` passes on a live `UITextView`.
@MainActor
final class MarkdownVisualHighlightController {
    struct Context {
        var baseFont: UIFont
        var typography: DocumentTypography
        var textColor: UIColor
        var noteCitationStyle: NoteCitationStyle
        var isEditable: Bool
        var accentColor: UIColor
    }

    func highlightWholeDocument(in textView: UITextView, context: Context) {
        let length = textView.textStorage.length
        // Restore scroll *before* TextKit 2 viewport layout — laying out inside the
        // first preserve paints at a stale offset (visible caret jump → snap-back).
        textView.withPreservedContentOffset {
            EditorPerformanceLog.measureSync(
                "highlightWhole",
                logLabel: "highlightWhole",
                charCount: length
            ) {
                let fullRange = NSRange(location: 0, length: length)
                MarkdownSyntaxHighlighter.applyHighlighting(
                    to: textView.textStorage,
                    in: fullRange,
                    theme: theme(from: context)
                )
            }
        }
        textView.withPreservedContentOffset {
            Self.layoutViewportIfNeeded(in: textView)
        }
    }

    private static func layoutViewportIfNeeded(in textView: UITextView) {
        textView.layoutIfNeeded()
        textView.textLayoutManager?.textViewportLayoutController.layoutViewport()
    }

    func resetPlainAttributes(in textView: UITextView, textColor: UIColor, baseFont: UIFont) {
        let fullRange = NSRange(location: 0, length: textView.textStorage.length)
        guard fullRange.length > 0 else { return }
        textView.textStorage.setAttributes(
            [.font: baseFont, .foregroundColor: textColor],
            range: fullRange
        )
    }

    /// Re-highlights the paragraph being edited plus the paragraph just before it.
    ///
    /// Called from typing paths only (never on selection change: markers are always collapsed,
    /// so moving the caret changes no attributes). The previous paragraph is needed for Enter:
    /// splitting `**a|b**` leaves the first half (`**a`) with stale bold/collapsed-marker
    /// attributes that only a re-tokenize of that half can fix. It is derived from the current
    /// paragraph (stateless), so it can never go stale after caret moves.
    func reformatAroundCaret(in textView: UITextView, context: Context) {
        let ns = textView.text as NSString
        guard ns.length > 0 else { return }
        let currentParagraph = paragraphRangeForCaret(textView.selectedRange, in: ns)

        var ranges = [currentParagraph]
        if currentParagraph.location > 0 {
            ranges.append(ns.paragraphRange(for: NSRange(location: currentParagraph.location - 1, length: 0)))
        }

        // UTF-16 window size only (sum of paragraph ranges) — no string copies for logging.
        let windowLength = ranges.reduce(0) { $0 + $1.length }
        let currentTheme = theme(from: context)
        let chapterAdjacent = Self.isAdjacentToChapterMarker(
            in: textView.textStorage,
            paragraphRange: currentParagraph
        )
        let applyHighlight = {
            EditorPerformanceLog.measureSync(
                "reformatAroundCaret",
                logLabel: "reformatAroundCaret",
                charCount: windowLength,
                extra: "paragraphs=\(ranges.count) chapterAdjacent=\(chapterAdjacent)"
            ) {
                for range in ranges {
                    MarkdownSyntaxHighlighter.applyHighlighting(
                        to: textView.textStorage,
                        in: range,
                        theme: currentTheme
                    )
                }
            }
        }
        // Attribute passes change line metrics (zero-width markers, heading fonts).
        // Restore the viewport anchor *before* `layoutViewport` — otherwise the caret
        // paints one frame at the stale offset, then snaps back when offset is restored.
        textView.withPreservedContentOffset {
            applyHighlight()
        }
        textView.withPreservedContentOffset {
            Self.layoutViewportIfNeeded(in: textView)
        }
    }

    private static func isAdjacentToChapterMarker(
        in textStorage: NSTextStorage,
        paragraphRange: NSRange
    ) -> Bool {
        let length = textStorage.length
        guard length > 0 else { return false }
        if textStorage.attribute(
            .chapterChip,
            at: safeCharacterIndex(paragraphRange.location, length: length),
            effectiveRange: nil
        ) != nil {
            return true
        }
        let ns = textStorage.string as NSString
        if paragraphRange.upperBound < length {
            let next = ns.paragraphRange(for: NSRange(location: paragraphRange.upperBound, length: 0))
            if textStorage.attribute(
                .chapterChip,
                at: safeCharacterIndex(next.location, length: length),
                effectiveRange: nil
            ) != nil {
                return true
            }
        }
        if paragraphRange.location > 0 {
            let prev = ns.paragraphRange(for: NSRange(location: paragraphRange.location - 1, length: 0))
            if textStorage.attribute(
                .chapterChip,
                at: safeCharacterIndex(prev.location, length: length),
                effectiveRange: nil
            ) != nil {
                return true
            }
        }
        return false
    }

    private static func safeCharacterIndex(_ location: Int, length: Int) -> Int {
        guard length > 0 else { return 0 }
        return min(max(0, location), length - 1)
    }

    private func paragraphRangeForCaret(_ range: NSRange, in ns: NSString) -> NSRange {
        let length = ns.length
        guard length > 0 else { return NSRange(location: 0, length: 0) }
        let anchor = Self.safeCharacterIndex(range.location, length: length)
        return ns.paragraphRange(for: NSRange(location: anchor, length: 0))
    }

    private func theme(from context: Context) -> MarkdownSyntaxHighlighter.Theme {
        MarkdownSyntaxHighlighter.Theme(
            baseFont: context.baseFont,
            typography: context.typography,
            textColor: context.textColor,
            accentColor: context.accentColor,
            noteCitationStyle: context.noteCitationStyle,
            chapterControlsEnabled: context.isEditable
        )
    }
}
