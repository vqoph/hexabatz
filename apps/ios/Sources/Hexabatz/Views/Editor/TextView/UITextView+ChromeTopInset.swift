import UIKit

extension UITextView {
    /// Reserves vertical space under an overlaid editor chrome so content is not
    /// covered when scrolled to the top. Compensates `contentOffset` so mid-document
    /// hide/show does not visually jump.
    ///
    /// Does **not** install a hit-test exclusion band. Exclusion that matches
    /// `contentInset.top` still rejects taps in view coordinates for `y < inset`, but
    /// the first *visual* text lines sit at `y ≈ inset` — fine in isolation. The real
    /// dead band was a SwiftUI chrome `contentShape` taller than the painted bars
    /// swallowing those taps before UIKit. Chrome bars own their hit targets; the text
    /// view must accept taps on the first lines.
    func applyEditorChromeTopInset(_ top: CGFloat) {
        let clamped = max(0, top.rounded())
        let oldTop = contentInset.top
        // Clear any legacy exclusion from earlier builds so a recycled text view
        // cannot keep a dead band after this code path runs.
        if let editor = self as? MarkdownEditorTextView {
            editor.chromeExclusionHeight = 0
        }
        guard abs(clamped - oldTop) > 0.5 else { return }

        var inset = contentInset
        inset.top = clamped
        contentInset = inset
        verticalScrollIndicatorInsets.top = clamped

        var offset = contentOffset
        offset.y -= clamped - oldTop
        let minY = -clamped
        let maxY = max(
            minY,
            contentSize.height - bounds.height + contentInset.bottom
        )
        offset.y = min(max(offset.y, minY), maxY)
        contentOffset = offset
    }
}
