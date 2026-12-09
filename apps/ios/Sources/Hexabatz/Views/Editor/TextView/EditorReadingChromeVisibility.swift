import Foundation

/// Docs-like reading chrome: nav visibility is driven by surface mode + scroll (View only).
enum EditorReadingChromeVisibility {
    /// Whether the navigation chrome should be on-screen.
    ///
    /// - Edit / Find: always visible.
    /// - View + at top: visible.
    /// - View + scroll down: hidden.
    /// - View + scroll up: visible.
    /// - Idle (`direction == nil`, not at top): keep current.
    static func isNavVisible(
        mode: EditorSurfaceMode,
        isFindOpen: Bool,
        isAtTop: Bool,
        scrollDirection: ScrollFabDirection?,
        currentlyVisible: Bool
    ) -> Bool {
        if mode == .edit || isFindOpen {
            return true
        }
        if isAtTop {
            return true
        }
        switch scrollDirection {
        case .down:
            return false
        case .up:
            return true
        case nil:
            return currentlyVisible
        }
    }
}
