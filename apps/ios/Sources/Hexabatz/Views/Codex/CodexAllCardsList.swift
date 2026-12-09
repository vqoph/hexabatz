import SwiftUI

/// Scrollable waterfall of all Codex cards (All browse mode).
struct CodexAllCardsList: View {
    let cards: [CodexCard]
    let colors: AppTheme.Palette
    let bottomInset: CGFloat
    let onOpenCard: (String) -> Void

    var body: some View {
        ScrollView {
            LazyVStack(spacing: Spacing.md + 2) {
                ForEach(Array(cards.enumerated()), id: \.element.id) { index, card in
                    CodexCardRowButton(
                        card: card,
                        index: index,
                        colors: colors,
                        buttonStyle: .plain,
                        onOpen: onOpenCard
                    )
                }
            }
            .padding(Spacing.md)
            .padding(.bottom, bottomInset)
        }
    }
}
