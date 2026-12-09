import SwiftUI

/// Empty waterfall placeholder (no cards, or no search matches).
struct CodexEmptyState: View {
    let browseMode: CodexBrowseMode
    let isSearching: Bool
    let isReadOnly: Bool
    let colors: AppTheme.Palette

    var body: some View {
        ContentUnavailableView {
            Label {
                Text(browseMode.emptyTitle(isSearching: isSearching))
            } icon: {
                AppIcon(name: .layers, size: 40)
            }
        } description: {
            Text(
                isSearching
                    ? "Try a different search."
                    : (isReadOnly
                        ? "Codex notes for characters, themes, and plot threads will show up here."
                        : "Tap + to add a note for characters, themes, or plot threads.")
            )
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(colors.background)
    }
}
