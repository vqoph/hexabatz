import UIKit

/// Dashed folio rules overlaid on the editor (scroll-mode page markers).
/// Full-bleed width with optional elbow when a break cuts mid-line (web déroulé).
final class PageFlowDividerOverlay: UIView {
    struct Divider: Equatable {
        /// Y in text-view content coordinates (same space as `caretRect`).
        var contentY: CGFloat
        /// 1-based folio of the page that ended at this break.
        var folio: Int
        /// Break X in text-view coordinates (content space); elbow when mid-line.
        var breakX: CGFloat
        /// Line height at the break; drives elbow vertical step.
        var lineHeight: CGFloat
        /// Mid-paragraph break → draw a right-edge elbow when there is room.
        var isInline: Bool
        /// When true, sit the whole row just above `contentY` (legacy chip-top anchor).
        /// Chapter placement now uses pre-adjusted `contentY` from `PageFlowGeometry` instead.
        var alignAbove: Bool = false
    }

    var dividers: [Divider] = [] {
        didSet { rebuildIfNeeded() }
    }

    private weak var textView: UITextView?
    private var rowViews: [PageFlowDividerRow] = []

    override init(frame: CGRect) {
        super.init(frame: frame)
        isUserInteractionEnabled = false
        backgroundColor = .clear
        clipsToBounds = false
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) {
        fatalError("init(coder:) has not been implemented")
    }

    func attach(to textView: UITextView) {
        self.textView = textView
        if superview !== textView {
            removeFromSuperview()
            textView.addSubview(self)
        }
        // TextKit chapter chrome paints above late-added siblings; keep folios on top.
        textView.bringSubviewToFront(self)
        layer.zPosition = 1_000
        syncFrameToViewport()
        rebuildIfNeeded()
    }

    func detach() {
        removeFromSuperview()
        textView = nil
        rowViews.forEach { $0.removeFromSuperview() }
        rowViews = []
        dividers = []
    }

    /// Call from `scrollViewDidScroll` / layout so rows track content.
    func syncToScroll() {
        syncFrameToViewport()
        layoutRows()
    }

    private func syncFrameToViewport() {
        guard let textView else { return }
        frame = textView.bounds
    }

    private func rebuildIfNeeded() {
        while rowViews.count > dividers.count {
            rowViews.removeLast().removeFromSuperview()
        }
        while rowViews.count < dividers.count {
            let row = PageFlowDividerRow()
            addSubview(row)
            rowViews.append(row)
        }
        for (index, divider) in dividers.enumerated() {
            rowViews[index].configure(divider, textView: textView)
        }
        layoutRows()
    }

    private func layoutRows() {
        guard let textView else { return }
        // Map content Y into the overlay viewport. Use contentOffset only — do not add
        // adjustedContentInset.top. Editor chrome reserves space via contentInset.top and
        // contentOffset already encodes that (resting offset ≈ -inset); adding inset again
        // shifts folio rules upward into chapter chips.
        let fullWidth = bounds.width
        for (index, divider) in dividers.enumerated() {
            let row = rowViews[index]
            let height = row.preferredHeight
            let screenY = Self.viewportY(
                contentY: divider.contentY,
                contentOffsetY: textView.contentOffset.y
            )
            // Elbow: pin SVG top near the break line top (web line-top + rule air).
            // Chapter: entire row just above the chip top.
            // Straight rule: center on the break Y.
            let originY: CGFloat
            if row.showsElbow {
                originY = screenY - PageFlowDividerRow.ruleAir
            } else if divider.alignAbove {
                originY = screenY - height - PageFlowDividerRow.ruleAir
            } else {
                originY = screenY - height / 2
            }
            row.frame = CGRect(x: 0, y: originY, width: fullWidth, height: height)
        }
    }

    /// Content → overlay viewport Y. `contentOffset` already reflects chrome/keyboard insets.
    static func viewportY(contentY: CGFloat, contentOffsetY: CGFloat) -> CGFloat {
        contentY - contentOffsetY
    }
}

private final class PageFlowDividerRow: UIView {
    static let ruleAir: CGFloat = 4
    private static let edgeEps: CGFloat = 8
    private static let labelWidth: CGFloat = 28
    private static let labelHeight: CGFloat = 18
    private static let labelTrailingInset: CGFloat = 4

    private(set) var preferredHeight: CGFloat = 18
    private(set) var showsElbow = false

    private let rule = ElbowDashedRuleView()
    private let label = UILabel()

    override init(frame: CGRect) {
        super.init(frame: frame)
        isUserInteractionEnabled = false
        clipsToBounds = false
        addSubview(rule)
        addSubview(label)
        label.font = .systemFont(ofSize: 11, weight: .semibold)
        label.textAlignment = .right
        label.layer.cornerRadius = 9
        label.clipsToBounds = true
        label.text = "1"
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) {
        fatalError("init(coder:) has not been implemented")
    }

    func configure(_ divider: PageFlowDividerOverlay.Divider, textView: UITextView?) {
        label.text = "\(divider.folio)"
        applyColors(from: textView)

        let width = max(textView?.bounds.width ?? bounds.width, 1)
        let inset = textView?.textContainerInset ?? .zero
        let contentLeft = inset.left
        let contentRight = width - inset.right
        let breakX = min(width, max(0, divider.breakX))
        let roomLeft = breakX - contentLeft
        let roomRight = contentRight - breakX
        let elbow = divider.isInline
            && divider.lineHeight > 4
            && roomLeft > Self.edgeEps
            && roomRight > Self.edgeEps

        showsElbow = elbow
        if elbow {
            preferredHeight = divider.lineHeight + 2 * Self.ruleAir
            rule.elbowBreakX = breakX
            rule.elbowHeight = preferredHeight
        } else {
            preferredHeight = 18
            rule.elbowBreakX = nil
            rule.elbowHeight = 1
        }
        setNeedsLayout()
        rule.setNeedsDisplay()
    }

    private func applyColors(from textView: UITextView?) {
        let isDark = textView?.traitCollection.userInterfaceStyle == .dark
        // Stronger than web 0.16 — readable on phone screens.
        rule.strokeColor = isDark
            ? UIColor.white.withAlphaComponent(0.42)
            : UIColor.black.withAlphaComponent(0.38)
        label.textColor = isDark
            ? UIColor(white: 0.78, alpha: 1)
            : UIColor(red: 75 / 255, green: 85 / 255, blue: 99 / 255, alpha: 1)
        label.backgroundColor = textView?.backgroundColor ?? .systemBackground
    }

    override func layoutSubviews() {
        super.layoutSubviews()
        // Folio flush right; vertically centered on the upper rule segment for elbows.
        let labelY: CGFloat = showsElbow ? 0 : (bounds.height - Self.labelHeight) / 2
        label.frame = CGRect(
            x: bounds.width - Self.labelWidth - Self.labelTrailingInset,
            y: labelY,
            width: Self.labelWidth,
            height: Self.labelHeight
        )
        rule.frame = bounds
    }
}

/// Full-width dashed hairline, optionally with a mid-line elbow (web coude).
private final class ElbowDashedRuleView: UIView {
    var strokeColor: UIColor = UIColor.black.withAlphaComponent(0.38) {
        didSet { setNeedsDisplay() }
    }

    /// When set, draw `M 0 bottom H breakX V top H width` like the web SVG.
    var elbowBreakX: CGFloat? {
        didSet { setNeedsDisplay() }
    }

    var elbowHeight: CGFloat = 1 {
        didSet { setNeedsDisplay() }
    }

    override init(frame: CGRect) {
        super.init(frame: frame)
        backgroundColor = .clear
        isOpaque = false
        contentMode = .redraw
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) {
        fatalError("init(coder:) has not been implemented")
    }

    override func draw(_ rect: CGRect) {
        guard let context = UIGraphicsGetCurrentContext(), bounds.width > 0 else { return }
        context.setStrokeColor(strokeColor.cgColor)
        context.setLineWidth(1.25)
        context.setLineDash(phase: 0, lengths: [3, 3])
        context.setLineJoin(.miter)
        context.setLineCap(.square)

        if let breakX = elbowBreakX, elbowHeight > 2 {
            let bottom = bounds.height - 0.5
            let top: CGFloat = 0.5
            let x = min(max(0, breakX), bounds.width)
            context.move(to: CGPoint(x: 0, y: bottom))
            context.addLine(to: CGPoint(x: x, y: bottom))
            context.addLine(to: CGPoint(x: x, y: top))
            context.addLine(to: CGPoint(x: bounds.width, y: top))
        } else {
            let y = bounds.midY
            context.move(to: CGPoint(x: 0, y: y))
            context.addLine(to: CGPoint(x: bounds.width, y: y))
        }
        context.strokePath()
    }
}
