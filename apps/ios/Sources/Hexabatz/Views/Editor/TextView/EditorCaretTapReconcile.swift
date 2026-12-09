import Foundation
import CoreGraphics

/// Policy for re-resolving the caret after a tap when TextKit 2 hit-testing is stale.
///
/// After typing, visual highlight reveals markdown markers near the caret. A retap
/// elsewhere lets UIKit place the caret first; then `reformatAroundCaret` collapses
/// the previous paragraph's markers and shifts line metrics by ~1–2 lines. Re-querying
/// `closestPosition` against the original touch point after that layout pass puts the
/// caret back where the user tapped.
enum EditorCaretTapReconcile {
    static let tapMovementThreshold: CGFloat = 10

    /// Whether this touch sequence should re-resolve a collapsed caret (not drag / multi-tap).
    static func shouldReconcile(
        touchCount: Int,
        tapCount: Int,
        movedBeyondTap: Bool,
        selectionLength: Int
    ) -> Bool {
        guard touchCount == 1 else { return false }
        guard tapCount <= 1 else { return false }
        guard !movedBeyondTap else { return false }
        guard selectionLength == 0 else { return false }
        return true
    }

    /// True when finger travel from touch-down exceeds the tap threshold.
    static func didMoveBeyondTap(from start: CGPoint, to current: CGPoint) -> Bool {
        let dx = current.x - start.x
        let dy = current.y - start.y
        let limit = tapMovementThreshold
        return (dx * dx + dy * dy) > limit * limit
    }

    /// Collapsed caret range at `utf16Offset`, pushed out of chapter marker lines when needed.
    static func collapsedCaretRange(utf16Offset: Int, textLength: Int, text: String) -> NSRange {
        let location = min(max(0, utf16Offset), max(0, textLength))
        var range = NSRange(location: location, length: 0)
        if let adjusted = ChapterMarkerSelection.adjustedSelection(range, in: text) {
            range = adjusted
        }
        return range
    }
}
