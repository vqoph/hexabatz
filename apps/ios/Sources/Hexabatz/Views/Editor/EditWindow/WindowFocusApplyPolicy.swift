import Foundation

/// Decides how to finish a `prepareWindowFocus` remount without racing SwiftUI.
///
/// Waiting solely on `onExternalMarkdownApplied` can stall until an unrelated UI
/// refresh (e.g. opening a menu) forces `updateUIView` — find then never paints/scrolls.
enum WindowFocusApplyPolicy {
    enum RemountAction: Equatable {
        /// Live `UITextView` is available — sync the mounted buffer and apply immediately.
        case syncAndApply
        /// No text view yet (e.g. outline before `onBecomeReady`) — wait for external apply.
        case waitForExternalApply
    }

    /// Prefer eager sync whenever the text view is already attached.
    static func remountAction(hasTextView: Bool) -> RemountAction {
        hasTextView ? .syncAndApply : .waitForExternalApply
    }

    /// True when the live buffer already shows the expected display string.
    static func isBufferSynced(textViewText: String, expectedDisplayText: String) -> Bool {
        textViewText == expectedDisplayText
    }
}
