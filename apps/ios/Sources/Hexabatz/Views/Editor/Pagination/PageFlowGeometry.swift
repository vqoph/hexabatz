import UIKit

/// Maps destination pagination break positions onto the live `UITextView`.
///
/// Page count / breaks come from the API (or local destination measure) — never
/// from live editor column width. This helper only converts UTF-16 `pos` → content Y.
@MainActor
enum PageFlowGeometry {
    /// Minimum breathing room between a folio rule and chapter chip edges.
    private static let chapterEdgePadding: CGFloat = 10

    enum BreakPlacement: Equatable {
        case standard
        case beforeChapter(markerPos: Int)
        case afterChapter(markerPos: Int)
    }

    /// Classifies where a destination break should anchor in the live editor.
    static func breakPlacement(at pos: Int, in text: String) -> BreakPlacement {
        if ChapterMarkerMarkdown.isChapterMarkerAt(utf16Offset: pos, in: text) {
            return .beforeChapter(markerPos: pos)
        }
        if let chapterPos = chapterMarkerPosPrecedingBreak(at: pos, in: text) {
            return .afterChapter(markerPos: chapterPos)
        }
        return .standard
    }

    /// Content Y for a pagination break, with chapter-aware placement so folio rules
    /// sit in the whitespace before / after chapter chips instead of through them.
    static func dividerContentY(forBreakAt pos: Int, in textView: UITextView) -> CGFloat? {
        let text = textView.text ?? ""
        switch breakPlacement(at: pos, in: text) {
        case .beforeChapter(let markerPos):
            return dividerYBeforeChapter(atMarkerPos: markerPos, in: textView)
        case .afterChapter(let markerPos):
            return dividerYAfterChapter(atMarkerPos: markerPos, in: textView)
        case .standard:
            return lineTopContentY(forUTF16Pos: pos, in: textView)
        }
    }

    /// Content Y for a UTF-16 document position (top of the glyph's line).
    static func contentY(forUTF16Pos pos: Int, in textView: UITextView) -> CGFloat? {
        lineTopContentY(forUTF16Pos: pos, in: textView)
    }

    // MARK: - Chapter placement

    private static func dividerYBeforeChapter(atMarkerPos pos: Int, in textView: UITextView) -> CGFloat? {
        guard let chip = chapterChipContentRect(atMarkerPos: pos, in: textView) else {
            return lineTopContentY(forUTF16Pos: pos, in: textView)
        }
        let spacingBefore = paragraphSpacingBefore(at: pos, in: textView)
        let gapTop = chip.minY - spacingBefore
        if spacingBefore > chapterEdgePadding * 2 {
            return gapTop + spacingBefore * 0.5
        }
        return chip.minY - chapterEdgePadding
    }

    private static func dividerYAfterChapter(atMarkerPos pos: Int, in textView: UITextView) -> CGFloat? {
        guard let chip = chapterChipContentRect(atMarkerPos: pos, in: textView) else {
            return lineTopContentY(forUTF16Pos: pos, in: textView)
        }
        let spacingAfter = paragraphSpacingAfter(at: pos, in: textView)
        let padding = max(
            chapterEdgePadding,
            spacingAfter > 0 ? spacingAfter * 0.5 : baseLineHeight(in: textView) * 0.35
        )
        return chip.maxY + padding
    }

    /// When pagination closes the chapter page, the break sits at the next block's `pos`
    /// (possibly after blank lines). Walk backward to the nearest chapter marker.
    private static func chapterMarkerPosPrecedingBreak(at pos: Int, in text: String) -> Int? {
        let ns = text as NSString
        guard ns.length > 0, pos >= 0, pos <= ns.length else { return nil }

        var search = min(pos, ns.length - 1)
        while true {
            let paragraphRange = ns.paragraphRange(for: NSRange(location: search, length: 0))
            let line = ns.substring(with: paragraphRange)
                .trimmingCharacters(in: .whitespacesAndNewlines)
            if !line.isEmpty {
                if ChapterMarkerMarkdown.isChapterMarkerLine(line) {
                    return paragraphRange.location
                }
                return nil
            }
            guard paragraphRange.location > 0 else { return nil }
            search = paragraphRange.location - 1
        }
    }

    private static func chapterChipContentRect(atMarkerPos pos: Int, in textView: UITextView) -> CGRect? {
        guard let text = textView.text,
              ChapterMarkerMarkdown.isChapterMarkerAt(utf16Offset: pos, in: text)
        else { return nil }

        if let fragmentRect = chapterLayoutFragmentRect(atMarkerPos: pos, in: textView) {
            return fragmentRect
        }

        let ns = text as NSString
        let paraRange = ns.paragraphRange(for: NSRange(location: pos, length: 0))
        guard let start = textView.position(from: textView.beginningOfDocument, offset: paraRange.location),
              let end = textView.position(
                  from: textView.beginningOfDocument,
                  offset: min(paraRange.upperBound, ns.length)
              ),
              let textRange = textView.textRange(from: start, to: end)
        else { return nil }

        let union = textView.selectionRects(for: textRange).reduce(CGRect.null) { partial, rect in
            partial.isNull ? rect.rect : partial.union(rect.rect)
        }
        guard rectIsUsable(union), union.height > 0 else { return nil }

        let lineHeight = paragraphLineHeight(at: pos, in: textView)
        let inset = textView.textContainerInset
        return CGRect(
            x: inset.left,
            y: union.minY,
            width: max(0, textView.bounds.width - inset.left - inset.right),
            height: max(union.height, lineHeight)
        )
    }

    private static func chapterLayoutFragmentRect(atMarkerPos pos: Int, in textView: UITextView) -> CGRect? {
        guard let layoutManager = textView.textLayoutManager,
              let contentManager = layoutManager.textContentManager
        else { return nil }

        let length = (textView.text as NSString?)?.length ?? 0
        guard length > 0 else { return nil }
        let clamped = min(max(0, pos), length - 1)
        guard let location = contentManager.location(
            contentManager.documentRange.location,
            offsetBy: clamped
        ) else { return nil }

        var found: CGRect?
        layoutManager.enumerateTextLayoutFragments(from: location, options: [.ensuresLayout]) { fragment in
            guard fragment.rangeInElement.contains(location) else { return true }
            if let chipFragment = fragment as? ChapterChipFragment {
                found = chipFragment.contentVisualRect(in: textView)
            } else {
                let frame = fragment.layoutFragmentFrame
                let inset = textView.textContainerInset
                found = CGRect(
                    x: inset.left,
                    y: frame.minY + inset.top,
                    width: max(0, textView.bounds.width - inset.left - inset.right),
                    height: frame.height
                )
            }
            return false
        }
        return found
    }

    // MARK: - Standard line placement

    private static func lineTopContentY(forUTF16Pos pos: Int, in textView: UITextView) -> CGFloat? {
        let length = (textView.text as NSString?)?.length ?? 0
        let clamped = min(max(0, pos), max(0, length))
        guard let position = textView.position(from: textView.beginningOfDocument, offset: clamped)
        else { return nil }
        let rect = textView.caretRect(for: position)
        guard rectIsUsable(rect) else { return nil }
        return rect.minY
    }

    private static func paragraphSpacingBefore(at pos: Int, in textView: UITextView) -> CGFloat {
        guard textView.textStorage.length > 0 else { return 0 }
        let index = min(max(0, pos), textView.textStorage.length - 1)
        let style = textView.textStorage.attribute(.paragraphStyle, at: index, effectiveRange: nil)
            as? NSParagraphStyle
        return style?.paragraphSpacingBefore ?? 0
    }

    private static func paragraphSpacingAfter(at pos: Int, in textView: UITextView) -> CGFloat {
        guard textView.textStorage.length > 0 else { return 0 }
        let index = min(max(0, pos), textView.textStorage.length - 1)
        let style = textView.textStorage.attribute(.paragraphStyle, at: index, effectiveRange: nil)
            as? NSParagraphStyle
        return style?.paragraphSpacing ?? 0
    }

    private static func paragraphLineHeight(at pos: Int, in textView: UITextView) -> CGFloat {
        guard textView.textStorage.length > 0 else { return 18 }
        let index = min(max(0, pos), textView.textStorage.length - 1)
        let style = textView.textStorage.attribute(.paragraphStyle, at: index, effectiveRange: nil)
            as? NSParagraphStyle
        if let minHeight = style?.minimumLineHeight, minHeight > 1 {
            return minHeight
        }
        let font = textView.textStorage.attribute(.font, at: index, effectiveRange: nil) as? UIFont
        return font?.lineHeight ?? 18
    }

    private static func baseLineHeight(in textView: UITextView) -> CGFloat {
        textView.font?.lineHeight ?? 18
    }

    private static func rectIsUsable(_ rect: CGRect) -> Bool {
        rect.origin.x.isFinite
            && rect.origin.y.isFinite
            && rect.size.width.isFinite
            && rect.size.height.isFinite
            && !rect.isNull
            && !rect.isInfinite
    }
}

// MARK: - Chapter chip geometry

private extension ChapterChipFragment {
    /// Painted chip bounds in `UITextView` content coordinates (same space as `caretRect`).
    @MainActor
    func contentVisualRect(in textView: UITextView) -> CGRect {
        let frame = layoutFragmentFrame
        let inset = textView.textContainerInset
        return CGRect(
            x: inset.left,
            y: frame.minY + inset.top,
            width: max(0, textView.bounds.width - inset.left - inset.right),
            height: frame.height
        )
    }
}
