#if canImport(UIKit)
import UIKit

// MARK: - Per-token content styles

extension MarkdownSyntaxHighlighter {
    /// Styles the visible content of `token` (markers are handled separately by `styleMarkers`).
    static func applyContentStyle(
        _ token: MarkdownToken,
        textStorage: NSMutableAttributedString,
        theme: Theme
    ) {
        if token.kind == .chapterMarker {
            applyChapterMarkerStyle(token, textStorage: textStorage, theme: theme)
            return
        }

        guard token.contentRange.length > 0,
              token.contentRange.location + token.contentRange.length <= textStorage.length
        else { return }

        let content = token.contentRange
        let basePoints = theme.baseFont.pointSize

        func setFont(size: CGFloat, bold: Bool = false, italic: Bool = false) {
            textStorage.addAttribute(
                .font,
                value: theme.typography.uiFont(ofSize: size, bold: bold, italic: italic),
                range: content
            )
        }

        switch token.kind {
        case .heading(let level):
            setFont(size: level == 1 ? 26 : (level == 2 ? 22 : 19), bold: true)
        case .blockquote:
            setFont(size: basePoints, italic: true)
            textStorage.addAttribute(.foregroundColor, value: theme.textColor.withAlphaComponent(0.65), range: content)
        case .link:
            textStorage.addAttribute(.foregroundColor, value: theme.accentColor, range: content)
            textStorage.addAttribute(.underlineStyle, value: NSUnderlineStyle.single.rawValue, range: content)
        case .noteLink(let noteId):
            setFont(size: basePoints * 0.75)
            textStorage.addAttribute(.baselineOffset, value: basePoints * 0.25, range: content)
            textStorage.addAttribute(.foregroundColor, value: theme.accentColor, range: content)
            textStorage.addAttribute(.kern, value: 0.4, range: content)
            if let url = URL(string: "note:\(noteId)") {
                textStorage.addAttribute(.link, value: url, range: content)
            }
        case .chapterMarker:
            break
        case .bold:
            let current = currentFont(textStorage, at: content.location, fallback: theme.baseFont)
            let italic = current.fontDescriptor.symbolicTraits.contains(.traitItalic)
            setFont(size: current.pointSize, bold: true, italic: italic)
        case .italic:
            let current = currentFont(textStorage, at: content.location, fallback: theme.baseFont)
            let bold = current.fontDescriptor.symbolicTraits.contains(.traitBold)
            setFont(size: current.pointSize, bold: bold, italic: true)
        case .superscript:
            setFont(size: basePoints * 0.75)
            textStorage.addAttribute(.baselineOffset, value: basePoints * 0.35, range: content)
        case .subscript:
            setFont(size: basePoints * 0.75)
            textStorage.addAttribute(.baselineOffset, value: -(basePoints * 0.2), range: content)
        case .strikethrough:
            textStorage.addAttribute(.strikethroughStyle, value: NSUnderlineStyle.single.rawValue, range: content)
        case .underline:
            textStorage.addAttribute(.underlineStyle, value: NSUnderlineStyle.single.rawValue, range: content)
        case .smallcaps:
            // Visual cue only — wire stays `[text]{.smallcaps}` (no string mutation).
            setFont(size: basePoints * 0.92)
            textStorage.addAttribute(.kern, value: 0.6, range: content)
        case .inlineMath, .displayMath:
            let mono = UIFont.monospacedSystemFont(ofSize: basePoints * 0.95, weight: .regular)
            textStorage.addAttribute(.font, value: mono, range: content)
            textStorage.addAttribute(.foregroundColor, value: theme.accentColor, range: content)
        case .citation:
            textStorage.addAttribute(.foregroundColor, value: theme.accentColor, range: content)
        case .bulletListItem, .orderedListItem, .dialogue:
            // Body text already applied by the baseline reset — keep list content readable.
            // A light hanging indent keeps items visually grouped without hiding them.
            let paragraph = (textStorage.attribute(
                .paragraphStyle,
                at: content.location,
                effectiveRange: nil
            ) as? NSParagraphStyle)?.mutableCopy() as? NSMutableParagraphStyle
                ?? NSMutableParagraphStyle()
            paragraph.firstLineHeadIndent = 0
            paragraph.headIndent = 12
            textStorage.addAttribute(.paragraphStyle, value: paragraph, range: token.range)
        }
    }

    private static func currentFont(
        _ textStorage: NSMutableAttributedString,
        at location: Int,
        fallback: UIFont
    ) -> UIFont {
        guard location < textStorage.length else { return fallback }
        return (textStorage.attribute(.font, at: location, effectiveRange: nil) as? UIFont) ?? fallback
    }
}

#endif
