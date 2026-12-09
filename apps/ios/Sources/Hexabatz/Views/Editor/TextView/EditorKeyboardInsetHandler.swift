import UIKit

/// Keeps a `UITextView` scrollable above the virtual keyboard by adjusting bottom insets.
///
/// `MarkdownTextEditor` sets `contentInsetAdjustmentBehavior = .never`, so UIKit does not
/// apply keyboard insets automatically; this handler adds them when the editor is focused.
@MainActor
final class EditorKeyboardInsetHandler {
    private weak var textView: UITextView?
    /// Tokens are cleared from `deinit` (nonisolated); access is otherwise MainActor-only.
    nonisolated(unsafe) private var observerTokens: [NSObjectProtocol] = []
    private var keyboardOverlap: CGFloat = 0

    deinit {
        for token in observerTokens {
            NotificationCenter.default.removeObserver(token)
        }
    }

    func attach(to textView: UITextView) {
        self.textView = textView
        stopObserving()
        let center = NotificationCenter.default
        let names: [Notification.Name] = [
            UIResponder.keyboardWillChangeFrameNotification,
            UIResponder.keyboardWillHideNotification,
        ]
        for name in names {
            let token = center.addObserver(
                forName: name,
                object: nil,
                queue: .main
            ) { [weak self] notification in
                // Extract Sendable payload before hopping to the main actor.
                let notificationName = notification.name
                let userInfo = notification.userInfo
                let frame = userInfo?[UIResponder.keyboardFrameEndUserInfoKey] as? CGRect
                let duration = userInfo?[UIResponder.keyboardAnimationDurationUserInfoKey] as? Double
                let curve = userInfo?[UIResponder.keyboardAnimationCurveUserInfoKey] as? UInt
                Task { @MainActor in
                    self?.handleKeyboardNotification(
                        name: notificationName,
                        keyboardFrame: frame,
                        animationDuration: duration,
                        animationCurve: curve
                    )
                }
            }
            observerTokens.append(token)
        }
    }

    func detach() {
        stopObserving()
        textView = nil
        keyboardOverlap = 0
    }

    func resetInsets() {
        guard let textView else { return }
        applyKeyboardOverlap(0, to: textView, animated: false, duration: nil, curve: nil)
    }

    func scrollCaretIntoViewIfNeeded() {
        guard let textView, keyboardOverlap > 0 else { return }
        textView.layoutIfNeeded()
        let selected = textView.selectedRange
        let caretRect: CGRect
        if let position = textView.position(
            from: textView.beginningOfDocument,
            offset: selected.location
        ) {
            caretRect = textView.caretRect(for: position)
        } else {
            textView.scrollRangeToVisible(selected)
            return
        }
        let inset = textView.adjustedContentInset
        let visibleRect = CGRect(
            x: textView.contentOffset.x + inset.left,
            y: textView.contentOffset.y + inset.top,
            width: max(0, textView.bounds.width - inset.left - inset.right),
            height: max(0, textView.bounds.height - inset.top - inset.bottom)
        )
        // Skip when the caret is far off-screen (scroll / jump FAB left it behind).
        // Otherwise keyboard show would yank the viewport back to the stale caret.
        guard EditorCaretVisibility.shouldScrollCaretIntoView(
            caretRect: caretRect,
            visibleRect: visibleRect
        ) else { return }
        textView.scrollRangeToVisible(selected)
    }

    private func stopObserving() {
        for token in observerTokens {
            NotificationCenter.default.removeObserver(token)
        }
        observerTokens.removeAll()
    }

    private func handleKeyboardNotification(
        name: Notification.Name,
        keyboardFrame: CGRect?,
        animationDuration: Double?,
        animationCurve: UInt?
    ) {
        guard let textView else { return }

        let overlap: CGFloat
        if name == UIResponder.keyboardWillHideNotification {
            overlap = 0
        } else if let frameValue = keyboardFrame {
            // Apply even when the find bar (not the document UITextView) is first responder —
            // otherwise matches scroll into a region covered by the keyboard.
            let keyboardFrameInView = textView.convert(frameValue, from: nil)
            overlap = max(0, textView.bounds.maxY - keyboardFrameInView.origin.y)
        } else {
            return
        }

        applyKeyboardOverlap(
            overlap,
            to: textView,
            animated: true,
            duration: animationDuration,
            curve: animationCurve
        )
    }

    private func applyKeyboardOverlap(
        _ overlap: CGFloat,
        to textView: UITextView,
        animated: Bool,
        duration: Double?,
        curve: UInt?
    ) {
        guard overlap != keyboardOverlap else { return }
        keyboardOverlap = overlap

        let apply = {
            var contentInset = textView.contentInset
            contentInset.bottom = overlap
            textView.contentInset = contentInset
            textView.verticalScrollIndicatorInsets.bottom = overlap
            self.scrollCaretIntoViewIfNeeded()
        }

        if animated,
           let duration,
           let curve
        {
            let options = UIView.AnimationOptions(rawValue: curve << 16)
            UIView.animate(withDuration: duration, delay: 0, options: options, animations: apply)
        } else {
            apply()
        }
    }
}
