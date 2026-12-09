import UIKit

extension UITextView {
    /// TextKit 2 hit-testing (`closestPosition`, tap caret) requires a fresh viewport
    /// layout after attribute edits / scroll — otherwise taps land ~1–2 lines off.
    /// Do not call from autosave while focused; save must not poke the live editor.
    func syncViewportLayoutForHitTesting() {
        layoutIfNeeded()
        textLayoutManager?.textViewportLayoutController.layoutViewport()
    }
}

/// Syncs TextKit 2 viewport layout around taps and re-resolves the caret from the touch
/// point after UIKit's pass (stale hit-testing after highlight / typing races a retap).
final class MarkdownEditorTextView: UITextView {
    /// Legacy top hit-test exclusion (pt). Always kept at 0 — chrome bars claim their
    /// own taps via opaque SwiftUI backgrounds; declining `y < contentInset.top` here
    /// recreated a dead band when a taller SwiftUI `contentShape` also covered the
    /// first visual text lines (keyboard caret still worked — selection skips hit-test).
    var chromeExclusionHeight: CGFloat = 0

    private var touchStartPoint: CGPoint?
    private var touchMovedBeyondTap = false

    override func point(inside point: CGPoint, with event: UIEvent?) -> Bool {
        // Exclusion intentionally unused (must stay 0). Kept as a named latch so tests
        // can prove inset application never reintroduces a top dead band.
        if chromeExclusionHeight > 0,
           !EditorChromeHeightPolicy.textViewHandlesTap(
               pointY: point.y,
               exclusionHeight: chromeExclusionHeight
           )
        {
            return false
        }
        return super.point(inside: point, with: event)
    }

    override func touchesBegan(_ touches: Set<UITouch>, with event: UIEvent?) {
        touchStartPoint = touches.first?.location(in: self)
        touchMovedBeyondTap = false
        syncViewportLayoutForHitTesting()
        super.touchesBegan(touches, with: event)
    }

    override func touchesMoved(_ touches: Set<UITouch>, with event: UIEvent?) {
        if let start = touchStartPoint, let current = touches.first?.location(in: self),
           EditorCaretTapReconcile.didMoveBeyondTap(from: start, to: current)
        {
            touchMovedBeyondTap = true
        }
        super.touchesMoved(touches, with: event)
    }

    override func touchesEnded(_ touches: Set<UITouch>, with event: UIEvent?) {
        syncViewportLayoutForHitTesting()
        let shouldReconcile = shouldReconcileCaret(from: touches)
        let point = touches.first?.location(in: self)
        super.touchesEnded(touches, with: event)

        defer {
            touchStartPoint = nil
            touchMovedBeyondTap = false
        }

        guard shouldReconcile, let point else { return }
        guard selectedRange.length == 0 else { return }
        reconcileCaret(at: point)
        // Highlight / layout from `textViewDidChangeSelection` can settle on the next turn.
        DispatchQueue.main.async { [weak self] in
            guard let self, self.selectedRange.length == 0 else { return }
            self.reconcileCaret(at: point)
        }
    }

    override func touchesCancelled(_ touches: Set<UITouch>, with event: UIEvent?) {
        touchStartPoint = nil
        touchMovedBeyondTap = false
        super.touchesCancelled(touches, with: event)
    }

    private func shouldReconcileCaret(from touches: Set<UITouch>) -> Bool {
        guard let touch = touches.first else { return false }
        return EditorCaretTapReconcile.shouldReconcile(
            touchCount: touches.count,
            tapCount: touch.tapCount,
            movedBeyondTap: touchMovedBeyondTap,
            selectionLength: 0
        )
    }

    private func reconcileCaret(at point: CGPoint) {
        syncViewportLayoutForHitTesting()
        guard let position = closestPosition(to: point) else { return }
        let length = (text as NSString?)?.length ?? 0
        let offset = offset(from: beginningOfDocument, to: position)
        let newRange = EditorCaretTapReconcile.collapsedCaretRange(
            utf16Offset: offset,
            textLength: length,
            text: text ?? ""
        )
        guard newRange != selectedRange else { return }
        selectedRange = newRange
        if !isFirstResponder {
            _ = becomeFirstResponder()
        }
    }
}
