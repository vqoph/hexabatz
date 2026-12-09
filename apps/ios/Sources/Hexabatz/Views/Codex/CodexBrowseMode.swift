import Foundation

enum CodexBrowseMode: String, CaseIterable {
    case all
    case fabulaNarration
    case sjuzhetNarration

    /// Default layer applied when creating a card from the FAB in this mode.
    var defaultLayer: CodexLayer? {
        switch self {
        case .fabulaNarration: .fabula
        case .sjuzhetNarration: .sjuzhet
        case .all: nil
        }
    }

    /// Caption under the mode toggle, or `nil` when no help is shown (All).
    func helpText(canReorder: Bool, isReadOnly: Bool) -> String? {
        switch self {
        case .all:
            return nil
        case .fabulaNarration:
            if canReorder {
                return "Story order (fabula) — drag the handles to reorder."
            }
            if isReadOnly {
                return "Story order (fabula)."
            }
            return "Story order (fabula). Clear search to reorder."
        case .sjuzhetNarration:
            return "How the story is told (sjuzhet)."
        }
    }

    /// Title for the empty waterfall state.
    func emptyTitle(isSearching: Bool) -> String {
        guard !isSearching else { return "No matching cards" }
        switch self {
        case .all: return "No Codex cards yet"
        case .fabulaNarration: return "No Fabula narration cards"
        case .sjuzhetNarration: return "No Sjuzhet narration cards"
        }
    }
}
