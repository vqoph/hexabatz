import UIKit

/// UTF-16 position plus its distance from the viewport top — stable across layout reflow.
struct ViewportScrollAnchor: Equatable {
    var utf16Offset: Int
    /// Distance from the visible top (below adjusted content inset) to the anchor line.
    var offsetFromViewportTop: CGFloat
}

extension UITextView {
    /// Approximate UTF-16 offset at the top of the visible viewport.
    var visibleUTF16Offset: Int {
        captureViewportScrollAnchor(preferSelection: false)?.utf16Offset ?? 0
    }

    /// Captures what the user is looking at so layout work can restore the same screenful.
    func captureViewportScrollAnchor(preferSelection: Bool = true) -> ViewportScrollAnchor? {
        let length = (text as NSString?)?.length ?? 0
        let inset = adjustedContentInset
        let visibleTop = contentOffset.y + inset.top
        let visibleBottom = contentOffset.y + bounds.height - inset.bottom

        if preferSelection, isFirstResponder, length > 0 {
            let caret = min(max(0, selectedRange.location), length)
            if let position = position(from: beginningOfDocument, offset: caret) {
                let rect = caretRect(for: position)
                if rect.origin.y.isFinite, rect.maxY >= visibleTop - 24, rect.minY <= visibleBottom + 24 {
                    let offsetFromTop = rect.minY - visibleTop
                    // Caret pinned to the viewport top: anchor visible content instead
                    // so line-height edits during highlight do not nudge scroll.
                    if offsetFromTop >= 24 {
                        return ViewportScrollAnchor(
                            utf16Offset: caret,
                            offsetFromViewportTop: offsetFromTop
                        )
                    }
                }
            }
        }

        let probe = CGPoint(
            x: bounds.minX + textContainerInset.left + 4,
            y: visibleTop + 8
        )
        guard let position = closestPosition(to: probe) else { return nil }
        let offset = offset(from: beginningOfDocument, to: position)
        let rect = caretRect(for: position)
        guard rect.origin.y.isFinite else { return nil }
        return ViewportScrollAnchor(
            utf16Offset: offset,
            offsetFromViewportTop: rect.minY - visibleTop
        )
    }

    func restoreViewportScrollAnchor(_ anchor: ViewportScrollAnchor) {
        let length = (text as NSString?)?.length ?? 0
        let clamped = min(max(0, anchor.utf16Offset), length)
        guard let position = position(from: beginningOfDocument, offset: clamped) else { return }
        let rect = caretRect(for: position)
        guard rect.origin.y.isFinite else { return }
        let inset = adjustedContentInset
        let targetY = rect.minY - inset.top - anchor.offsetFromViewportTop
        let maxY = max(-inset.top, contentSize.height - bounds.height + inset.bottom)
        let rawY = min(max(-inset.top, targetY), maxY)
        let scale = window?.screen.scale ?? traitCollection.displayScale
        let y = scale > 0 ? (rawY * scale).rounded() / scale : rawY
        guard abs(contentOffset.y - y) > 0.5 else { return }
        setContentOffset(CGPoint(x: contentOffset.x, y: y), animated: false)
    }

    /// Scrolls so `offset` is near the top of the viewport (edit-window shift continuity).
    func scrollToUTF16Offset(_ offset: Int) {
        let length = (text as NSString?)?.length ?? 0
        let clamped = min(max(0, offset), length)
        let range = NSRange(location: clamped, length: 0)
        layoutIfNeeded()
        scrollRangeToVisible(range)
        // Prefer pinning the restored offset near the top rather than only ensuring visibility.
        if let start = position(from: beginningOfDocument, offset: clamped) {
            let rect = caretRect(for: start)
            if rect.origin.y.isFinite {
                let inset = adjustedContentInset
                let targetY = max(-inset.top, rect.minY - inset.top - 8)
                setContentOffset(CGPoint(x: 0, y: targetY), animated: false)
            }
        }
    }

    /// Select + scroll a local UTF-16 range into view (Find / outline / chapter caret).
    /// When `pinToTop` is true, prefers pinning the range start near the viewport top.
    /// Honors `adjustedContentInset` so find matches stay above the keyboard when the
    /// find bar (not this text view) is first responder.
    func revealRange(_ range: NSRange, pinToTop: Bool = false) {
        let text = self.text ?? ""
        let clamped = MarkdownFormatting.clamped(range, in: text)
        selectedRange = clamped
        layoutIfNeeded()
        if pinToTop {
            scrollToUTF16Offset(clamped.location)
            return
        }
        scrollRangeToVisible(selectedRange)
        // `scrollRangeToVisible` can undershoot when bottom inset was applied for a
        // non-first-responder keyboard (find bar). Nudge so the range clears the inset.
        guard let start = position(from: beginningOfDocument, offset: clamped.location) else { return }
        let rect = caretRect(for: start)
        guard rect.origin.y.isFinite else { return }
        let inset = adjustedContentInset
        let visibleTop = contentOffset.y + inset.top
        let visibleBottom = contentOffset.y + bounds.height - inset.bottom
        if rect.minY < visibleTop || rect.maxY > visibleBottom {
            let targetY = min(
                max(-inset.top, rect.minY - inset.top - 8),
                max(-inset.top, contentSize.height - bounds.height + inset.bottom)
            )
            setContentOffset(CGPoint(x: contentOffset.x, y: targetY), animated: false)
        }
    }

    /// Keeps the scrollport still across layout-affecting editor work (PageFlow remap,
    /// attribute passes, buffer replace). Mirrors web `captureViewportAnchor` /
    /// `restoreViewportAnchor` — raw `contentOffset.y` drifts when line heights change.
    ///
    /// Callers must not force a viewport layout *inside* `work` before returning: that
    /// paints glyphs at the stale offset (caret jumps) and only then does restore snap
    /// back. Prefer attribute edits in `work`, then a second preserve around
    /// `layoutViewport` if hit-testing needs a fresh viewport.
    func withPreservedContentOffset(_ work: () -> Void) {
        let anchor = captureViewportScrollAnchor()
        let fallbackY = contentOffset.y
        // Suppress intermediate frames between metric-changing edits and offset restore
        // (otherwise typing shows a one-frame caret jump that then snaps back).
        UIView.performWithoutAnimation {
            work()
            layoutIfNeeded()
            if let anchor {
                restoreViewportScrollAnchor(anchor)
            } else if abs(contentOffset.y - fallbackY) > 0.5 {
                setContentOffset(CGPoint(x: contentOffset.x, y: fallbackY), animated: false)
            }
        }
    }
}
