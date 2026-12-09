import SwiftUI

/// Sjuzhet narration waterfall: sjuzhet cards, then unset with assign action.
struct CodexSjuzhetList: View {
    let sjuzhetCards: [CodexCard]
    let unsetCards: [CodexCard]
    let colors: AppTheme.Palette
    let bottomInset: CGFloat
    let isReadOnly: Bool
    let onOpenCard: (String) -> Void
    let onAssignLayer: (String, CodexLayer) -> Void

    var body: some View {
        ScrollView {
            LazyVStack(spacing: Spacing.md + 2) {
                ForEach(Array(sjuzhetCards.enumerated()), id: \.element.id) { index, card in
                    CodexCardRowButton(
                        card: card,
                        index: index,
                        colors: colors,
                        buttonStyle: .plain,
                        onOpen: onOpenCard
                    )
                }

                if !unsetCards.isEmpty {
                    Text("No layer")
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(colors.textSecondary)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .padding(.top, sjuzhetCards.isEmpty ? 0 : Spacing.sm)

                    ForEach(Array(unsetCards.enumerated()), id: \.element.id) { index, card in
                        CodexUnsetLayerSection(
                            card: card,
                            index: index,
                            assignLayer: .sjuzhet,
                            colors: colors,
                            isReadOnly: isReadOnly,
                            showLayerSticker: true,
                            buttonStyle: .plain,
                            onOpenCard: onOpenCard,
                            onAssignLayer: onAssignLayer
                        )
                    }
                }
            }
            .padding(Spacing.md)
            .padding(.bottom, bottomInset)
        }
    }
}
