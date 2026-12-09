import UIKit

/// Tap handling for visual-mode chapter marker chips (pencil → rename prompt only).
@MainActor
final class EditorChapterChipInteraction {
    var onChapterRename: ((Int, String) -> Void)?

    private(set) weak var tapRecognizer: UITapGestureRecognizer?

    func attachTapGesture(
        to textView: UITextView,
        target: Any,
        tapAction: Selector,
        delegate: UIGestureRecognizerDelegate
    ) {
        let tap = UITapGestureRecognizer(target: target, action: tapAction)
        tap.delegate = delegate
        tap.cancelsTouchesInView = true
        textView.addGestureRecognizer(tap)
        tapRecognizer = tap
    }

    func handleTap(at point: CGPoint, in textView: UITextView, mode: EditorMode) {
        guard let hit = chapterChipHit(in: textView, at: point, mode: mode),
              hit.zone == .pencil
        else { return }
        onChapterRename?(hit.line, hit.title)
    }

    func consumesTap(at point: CGPoint, in textView: UITextView, mode: EditorMode) -> Bool {
        chapterChipHit(in: textView, at: point, mode: mode) != nil
    }

    func chapterChipHit(
        in textView: UITextView,
        at point: CGPoint,
        mode: EditorMode
    ) -> (line: Int, title: String, zone: ChapterChipZone, rect: CGRect)? {
        guard mode == .visual else { return nil }
        textView.syncViewportLayoutForHitTesting()
        guard let position = textView.closestPosition(to: point)
        else { return nil }
        let index = textView.offset(from: textView.beginningOfDocument, to: position)
        let text = textView.text ?? ""
        guard let line = ChapterMarkerMarkdown.chapterMarkerLine(at: index, in: text) else {
            return nil
        }
        let ns = text as NSString
        var lineStart = 0
        var lineEnd = 0
        var contentsEnd = 0
        ns.getLineStart(
            &lineStart,
            end: &lineEnd,
            contentsEnd: &contentsEnd,
            for: NSRange(location: min(index, ns.length), length: 0)
        )
        guard let start = textView.position(from: textView.beginningOfDocument, offset: lineStart),
              let end = textView.position(from: textView.beginningOfDocument, offset: min(lineEnd, ns.length)),
              let textRange = textView.textRange(from: start, to: end)
        else { return nil }

        let union = textView.selectionRects(for: textRange).reduce(CGRect.null) { partial, rect in
            partial.isNull ? rect.rect : partial.union(rect.rect)
        }
        guard !union.isNull, union.height > 0 else { return nil }
        let inset = textView.textContainerInset
        let rect = CGRect(
            x: inset.left,
            y: union.minY,
            width: max(0, textView.bounds.width - inset.left - inset.right),
            height: union.height
        )
        guard rect.insetBy(dx: 0, dy: -8).contains(point) else { return nil }

        let chip = textView.textStorage.attribute(
            .chapterChip,
            at: lineStart,
            effectiveRange: nil
        ) as? ChapterChipStyle
        let title = ChapterMarkerMarkdown.chapterTitle(
            from: ns.substring(with: NSRange(location: lineStart, length: max(0, contentsEnd - lineStart)))
        ) ?? chip?.title ?? ""
        let zone = chip?.zone(at: point, in: rect) ?? .label
        return (line, title, zone, rect)
    }
}
