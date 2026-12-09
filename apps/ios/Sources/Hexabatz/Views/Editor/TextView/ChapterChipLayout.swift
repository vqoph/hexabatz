#if canImport(UIKit)
import UIKit

extension NSAttributedString.Key {
    /// Payload for visual-mode chapter chrome (web scroll / déroulé chip).
    static let chapterChip = NSAttributedString.Key("hexabatz.chapterChip")
}

enum ChapterChipZone: Equatable {
    case label
    case pencil
}

/// Frames inside a chapter chip: label · pencil (rename).
struct ChapterChipFrames: Equatable {
    var label: CGRect
    var pencil: CGRect
}

/// Drawing metrics for a chapter marker chip. Stored on the attributed string so
/// `NSTextLayoutFragment` can paint a full-width bar without mutating the markdown.
final class ChapterChipStyle: NSObject {
    let fill: UIColor
    let border: UIColor
    let prefixColor: UIColor
    let prefixFont: UIFont
    let prefix: String
    let title: String
    let iconColor: UIColor
    let paddingX: CGFloat
    let paddingY: CGFloat
    let borderWidth: CGFloat
    let letterSpacing: CGFloat
    let iconSize: CGFloat
    let gap: CGFloat
    let showsPencil: Bool

    /// Empty — web scroll chips show the title only (no "Chapter:" label).
    static let prefixText = ""

    /// Web scroll chip fill: indigo-500 @ 8% light / 15% dark.
    static let defaultFill = UIColor { traits in
        let alpha: CGFloat = traits.userInterfaceStyle == .dark ? 0.15 : 0.08
        return UIColor(red: 99 / 255, green: 102 / 255, blue: 241 / 255, alpha: alpha)
    }

    /// Web scroll left bar: indigo-500 @ 0.55 light / indigo-400 @ 0.6 dark.
    static let defaultBorder = UIColor { traits in
        if traits.userInterfaceStyle == .dark {
            return UIColor(red: 129 / 255, green: 140 / 255, blue: 248 / 255, alpha: 0.6)
        }
        return UIColor(red: 99 / 255, green: 102 / 255, blue: 241 / 255, alpha: 0.55)
    }

    static let defaultIconColor = UIColor { traits in
        if traits.userInterfaceStyle == .dark {
            return UIColor(red: 165 / 255, green: 180 / 255, blue: 252 / 255, alpha: 0.85)
        }
        return UIColor(red: 99 / 255, green: 102 / 255, blue: 241 / 255, alpha: 0.75)
    }

    var displayTitle: String {
        title.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty ? "Untitled" : title
    }

    init(
        fill: UIColor,
        border: UIColor,
        prefixColor: UIColor,
        prefixFont: UIFont,
        title: String,
        iconColor: UIColor,
        paddingX: CGFloat,
        paddingY: CGFloat,
        borderWidth: CGFloat = 3,
        prefix: String = ChapterChipStyle.prefixText,
        showsPencil: Bool = true
    ) {
        self.fill = fill
        self.border = border
        self.prefixColor = prefixColor
        self.prefixFont = prefixFont
        self.prefix = prefix
        self.title = title
        self.iconColor = iconColor
        self.paddingX = paddingX
        self.paddingY = paddingY
        self.borderWidth = borderWidth
        self.letterSpacing = prefixFont.pointSize * 0.01
        self.iconSize = 16
        self.gap = prefixFont.pointSize * 0.45
        self.showsPencil = showsPencil
        super.init()
    }

    func frames(in rect: CGRect) -> ChapterChipFrames {
        let iconY = rect.midY - iconSize / 2
        let labelX = rect.minX + borderWidth + paddingX
        var pencil = CGRect.zero
        if showsPencil {
            pencil = CGRect(
                x: rect.maxX - paddingX - iconSize,
                y: iconY,
                width: iconSize,
                height: iconSize
            )
        }
        let labelMaxX = showsPencil ? pencil.minX - gap : rect.maxX - paddingX
        let label = CGRect(
            x: labelX,
            y: rect.minY,
            width: max(0, labelMaxX - labelX),
            height: rect.height
        )
        return ChapterChipFrames(label: label, pencil: pencil)
    }

    func zone(at point: CGPoint, in rect: CGRect) -> ChapterChipZone? {
        guard rect.contains(point) else { return nil }
        let layout = frames(in: rect)
        let slop: CGFloat = 12
        if showsPencil, layout.pencil.insetBy(dx: -slop, dy: -slop).contains(point) {
            return .pencil
        }
        if layout.label.contains(point) {
            return .label
        }
        return nil
    }
}

/// Supplies a custom layout fragment for paragraphs tagged with `.chapterChip`.
final class ChapterChipLayoutDelegate: NSObject, NSTextLayoutManagerDelegate {
    /// UITextView may already own a layout delegate; forward non-chapter fragments to it.
    weak var forwarding: NSTextLayoutManagerDelegate?

    func textLayoutManager(
        _ textLayoutManager: NSTextLayoutManager,
        textLayoutFragmentFor location: any NSTextLocation,
        in textElement: NSTextElement
    ) -> NSTextLayoutFragment {
        if let paragraph = textElement as? NSTextParagraph,
           Self.chipStyle(in: paragraph) != nil
        {
            return ChapterChipFragment(textElement: textElement, range: textElement.elementRange)
        }
        if let forwarding {
            return forwarding.textLayoutManager?(
                textLayoutManager,
                textLayoutFragmentFor: location,
                in: textElement
            ) ?? NSTextLayoutFragment(textElement: textElement, range: textElement.elementRange)
        }
        return NSTextLayoutFragment(textElement: textElement, range: textElement.elementRange)
    }

    static func chipStyle(in paragraph: NSTextParagraph) -> ChapterChipStyle? {
        let attributed = paragraph.attributedString
        guard attributed.length > 0 else { return nil }
        if let style = attributed.attribute(.chapterChip, at: 0, effectiveRange: nil) as? ChapterChipStyle {
            return style
        }
        var found: ChapterChipStyle?
        attributed.enumerateAttribute(
            .chapterChip,
            in: NSRange(location: 0, length: attributed.length)
        ) { value, _, stop in
            if let style = value as? ChapterChipStyle {
                found = style
                stop.pointee = true
            }
        }
        return found
    }
}

/// Paints the web-scroll chapter chip: indigo wash, grip, aligned label, pencil.
final class ChapterChipFragment: NSTextLayoutFragment {
    override var renderingSurfaceBounds: CGRect {
        guard chipStyle != nil else { return super.renderingSurfaceBounds }
        // Keep bounds inside the fragment frame — extending upward (previous impl used
        // y: min(0, base.minY)) bled into the preceding line and misaligned caretRect
        // for paragraphs above chapter markers / folio breaks.
        return CGRect(
            x: -layoutFragmentFrame.minX,
            y: 0,
            width: containerWidth,
            height: layoutFragmentFrame.height
        )
    }

    override func draw(at renderingOrigin: CGPoint, in context: CGContext) {
        if let style = chipStyle {
            let rect = chipRect(at: renderingOrigin)
            context.saveGState()
            context.setFillColor(style.fill.cgColor)
            context.fill(rect)
            context.setFillColor(style.border.cgColor)
            context.fill(
                CGRect(
                    x: rect.minX,
                    y: rect.minY,
                    width: style.borderWidth,
                    height: rect.height
                )
            )
            UIGraphicsPushContext(context)
            drawChrome(style, in: rect)
            UIGraphicsPopContext()
            context.restoreGState()
        }
        super.draw(at: renderingOrigin, in: context)
    }

    private var chipStyle: ChapterChipStyle? {
        guard let paragraph = textElement as? NSTextParagraph else { return nil }
        return ChapterChipLayoutDelegate.chipStyle(in: paragraph)
    }

    private var containerWidth: CGFloat {
        textLayoutManager?.textContainer?.size.width ?? layoutFragmentFrame.width
    }

    private func chipRect(at renderingOrigin: CGPoint) -> CGRect {
        CGRect(
            origin: CGPoint(
                x: renderingOrigin.x - layoutFragmentFrame.minX,
                y: renderingOrigin.y
            ),
            size: CGSize(width: containerWidth, height: layoutFragmentFrame.height)
        )
    }

    private func drawChrome(_ style: ChapterChipStyle, in rect: CGRect) {
        let layout = style.frames(in: rect)
        let attrs: [NSAttributedString.Key: Any] = [
            .font: style.prefixFont,
            .foregroundColor: style.prefixColor,
            .kern: style.letterSpacing,
        ]
        let title = style.displayTitle as NSString
        let titleSize = title.size(withAttributes: attrs)
        let prefixSize = style.prefix.isEmpty
            ? .zero
            : (style.prefix as NSString).size(withAttributes: attrs)
        let textY = rect.midY - max(prefixSize.height, titleSize.height) / 2
        var textX = layout.label.minX
        if !style.prefix.isEmpty {
            (style.prefix as NSString).draw(
                at: CGPoint(x: textX, y: textY),
                withAttributes: attrs
            )
            textX += prefixSize.width
        }
        let titleWidth = max(0, layout.label.maxX - textX)
        title.draw(
            with: CGRect(x: textX, y: textY, width: titleWidth, height: titleSize.height),
            options: [.usesLineFragmentOrigin, .truncatesLastVisibleLine],
            attributes: attrs,
            context: nil
        )

        guard style.showsPencil else { return }
        let iconSize = style.iconSize
        let iconColor = style.iconColor
        let pencil = MainActor.assumeIsolated {
            AppIconImage.uiImage(
                .pencil,
                size: iconSize,
                color: iconColor
            )
        }
        pencil?.draw(in: layout.pencil)
    }
}
#endif
