import UIKit

/// Reports user scroll direction for the jump FAB (up/down), with edge suppression and idle hide.
/// Also reports top-edge contact so reading chrome can re-expand near the document start.
///
/// Direction flips use hysteresis so small finger wobbles do not thrash the FAB / chrome.
/// Every direction callback includes the current `atTop` so chrome never reads a stale SwiftUI state.
@MainActor
final class EditorScrollDirectionReporter {
    /// `(direction, isAtTop)` — `direction` is nil when suppressed / idle-hidden.
    var onDirectionChange: ((ScrollFabDirection?, Bool) -> Void)?
    /// `true` while the scroll view is pinned at (or past) the top content edge.
    var onAtTopEdgeChange: ((Bool) -> Void)?

    private var lastContentOffsetY: CGFloat?
    private var lastReportedDirection: ScrollFabDirection?
    /// `nil` until the first scroll sample — forces an initial at-top sync.
    private var lastReportedAtTop: Bool?
    private var idleHideTask: Task<Void, Never>?
    /// Minimum delta to adopt an initial direction (or reinforce the same one).
    private let scrollDirectionThreshold: CGFloat = 10
    /// Extra delta required to reverse an already-reported direction.
    private let directionFlipThreshold: CGFloat = 24
    private let edgeTolerance: CGFloat = 8
    private let idleHideNanoseconds: UInt64 = 1_800_000_000

    deinit {
        idleHideTask?.cancel()
    }

    func scrollViewDidScroll(_ scrollView: UIScrollView) {
        let offsetY = scrollView.contentOffset.y
        let inset = scrollView.adjustedContentInset
        let minY = -inset.top
        let maxY = max(minY, scrollView.contentSize.height - scrollView.bounds.height + inset.bottom)
        let atTop = offsetY <= minY + edgeTolerance

        defer { lastContentOffsetY = offsetY }

        reportAtTop(atTop)

        if atTop || offsetY >= maxY - edgeTolerance {
            reportDirection(nil, atTop: atTop)
            return
        }

        guard scrollView.isDragging || scrollView.isDecelerating else { return }
        guard let previousY = lastContentOffsetY else { return }

        let delta = offsetY - previousY
        let candidate: ScrollFabDirection = delta > 0 ? .down : .up
        let needed = lastReportedDirection == nil || lastReportedDirection == candidate
            ? scrollDirectionThreshold
            : directionFlipThreshold
        guard abs(delta) >= needed else { return }

        reportDirection(candidate, atTop: atTop)
        scheduleIdleHide()
    }

    private func reportAtTop(_ atTop: Bool) {
        guard lastReportedAtTop != atTop else { return }
        lastReportedAtTop = atTop
        onAtTopEdgeChange?(atTop)
    }

    private func reportDirection(_ direction: ScrollFabDirection?, atTop: Bool) {
        guard direction != lastReportedDirection else { return }
        lastReportedDirection = direction
        if direction == nil {
            idleHideTask?.cancel()
            idleHideTask = nil
        }
        onDirectionChange?(direction, atTop)
    }

    private func scheduleIdleHide() {
        idleHideTask?.cancel()
        let delay = idleHideNanoseconds
        idleHideTask = Task { @MainActor [weak self] in
            try? await Task.sleep(nanoseconds: delay)
            guard !Task.isCancelled else { return }
            // Idle hide must not invent an at-top; keep last known edge state.
            let atTop = self?.lastReportedAtTop ?? false
            self?.reportDirection(nil, atTop: atTop)
        }
    }
}
