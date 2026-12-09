import Foundation

/// Guards against treating edit-window remounts / UITextView round-trips as real edits
/// that would splice a truncated slice into the full document store.
///
/// Mirrors web `editWindowPersistPolicy.ts` — iOS `applyMountedBufferEdit` only skipped
/// exact equality; scroll remount bugs can still shrink the assembled body without these floors.
enum EditWindowPersistPolicy {
    /// Whether a local buffer edit should be ignored (no splice into full document).
    static func shouldIgnoreLocalEdit(localMarkdown: String, mountedMarkdown: String) -> Bool {
        if localMarkdown == mountedMarkdown {
            return true
        }

        // Trailing whitespace / blank-line only drift after remount.
        if localMarkdown.trimmingCharacters(in: .whitespacesAndNewlines)
            == mountedMarkdown.trimmingCharacters(in: .whitespacesAndNewlines)
        {
            return true
        }

        // Never replace a long mounted range with a much shorter local buffer.
        // Scroll→truncate failure mode (partial buffer / bad remount).
        if !mountedMarkdown.isEmpty,
           localMarkdown.count < Int(Double(mountedMarkdown.count) * 0.5)
        {
            return true
        }

        return false
    }

    /// Refuse to publish an assembled body that shrank sharply without an explicit delete.
    static func shouldRejectAssembledBodyShrink(previousFull: String, nextFull: String) -> Bool {
        if previousFull.isEmpty { return false }
        if nextFull.count >= previousFull.count { return false }
        // >25% sudden loss is not a normal keystroke; scroll remount bugs land here.
        return nextFull.count < Int(Double(previousFull.count) * 0.75)
    }
}
