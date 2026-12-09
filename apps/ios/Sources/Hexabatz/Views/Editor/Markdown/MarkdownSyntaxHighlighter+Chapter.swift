#if canImport(UIKit)
import UIKit

// MARK: - Chapter chip

extension MarkdownSyntaxHighlighter {
    /// Web scroll (déroulé) chapter chrome: indigo bar + title (no "Chapter:" prefix).
    /// The HTML comment stays in the string but is never revealed — rename via the chip pencil.
    static func applyChapterMarkerStyle(
        _ token: MarkdownToken,
        textStorage: NSMutableAttributedString,
        theme: Theme
    ) {
        guard token.range.location + token.range.length <= textStorage.length else { return }

        let titleSize = theme.baseFont.pointSize * 0.95
        let titleFont = theme.typography.uiFont(ofSize: titleSize, bold: true, italic: false)

        let paddingX = titleSize * 0.85
        let paddingY = titleSize * 0.55
        let title: String
        if token.contentRange.length > 0,
           token.contentRange.location + token.contentRange.length <= textStorage.length
        {
            title = (textStorage.string as NSString).substring(with: token.contentRange)
        } else {
            title = ""
        }
        let chip = ChapterChipStyle(
            fill: theme.chapterFill,
            border: theme.chapterBorder,
            prefixColor: theme.textColor,
            prefixFont: titleFont,
            title: title,
            iconColor: theme.chapterIconColor,
            paddingX: paddingX,
            paddingY: paddingY,
            showsPencil: theme.chapterControlsEnabled
        )
        let paragraph = NSMutableParagraphStyle()
        paragraph.paragraphSpacingBefore = theme.baseFont.lineHeight * 1.4
        // No spacing after: that gap shows as a white "jour" under the painted chip,
        // especially when the marker is the last line in the viewport.
        paragraph.paragraphSpacing = 0
        paragraph.minimumLineHeight = titleFont.lineHeight + paddingY * 2
        paragraph.maximumLineHeight = titleFont.lineHeight + paddingY * 2
        paragraph.alignment = .left

        let paragraphRange = (textStorage.string as NSString).paragraphRange(for: token.range)
        textStorage.addAttribute(.paragraphStyle, value: paragraph, range: paragraphRange)
        textStorage.addAttribute(.chapterChip, value: chip, range: paragraphRange)
        // Glyphs are painted by ChapterChipFragment so prefix, title, and icons share a baseline.
        textStorage.addAttribute(.foregroundColor, value: UIColor.clear, range: paragraphRange)
    }
}

#endif
