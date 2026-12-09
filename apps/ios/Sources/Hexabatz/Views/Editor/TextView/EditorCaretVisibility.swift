import CoreGraphics

/// Decides whether keyboard / selection handlers may call `scrollRangeToVisible`.
///
/// After the user scrolls away or taps the jump FAB, the caret often stays at the
/// old off-screen location. Scrolling it into view then yanks the viewport back
/// (looks like a caret teleport). While typing, the caret is already on screen —
/// `scrollRangeToVisible` on every selection tick causes visible jitter.
enum EditorCaretVisibility {
    /// True when the caret is partially clipped or near the viewport edge and
    /// should be scrolled into view (keyboard overlap, typing at the bottom line).
    static func shouldScrollCaretIntoView(caretRect: CGRect, visibleRect: CGRect) -> Bool {
        guard isFiniteRect(caretRect),
              !caretRect.isNull,
              !caretRect.isInfinite,
              isFiniteRect(visibleRect),
              visibleRect.height > 0
        else {
            return true
        }

        // Fully visible — including flush against the top edge (common edit position).
        if visibleRect.contains(caretRect) {
            return false
        }

        // Far off-screen after a programmatic jump — leave the viewport alone.
        let grace = visibleRect.insetBy(dx: 0, dy: -visibleRect.height)
        guard grace.intersects(caretRect) else { return false }

        // Partially clipped at an edge — scroll into view.
        return true
    }

    /// Public equivalent of CoreGraphics' package-level `CGRect.isFinite`.
    private static func isFiniteRect(_ rect: CGRect) -> Bool {
        rect.origin.x.isFinite
            && rect.origin.y.isFinite
            && rect.size.width.isFinite
            && rect.size.height.isFinite
    }
}

