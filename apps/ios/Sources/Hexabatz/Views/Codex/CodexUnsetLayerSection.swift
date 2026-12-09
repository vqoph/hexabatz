import SwiftUI

/// One unset-layer card: open row + optional "Assign … layer" action, parameterized by `CodexLayer`.
/// Callers own the "No layer" header (List `Section` header vs ScrollView `Text`) so layout chrome stays exact.
struct CodexUnsetLayerSection: View {
    let card: CodexCard
    let index: Int
    let assignLayer: CodexLayer
    let colors: AppTheme.Palette
    let isReadOnly: Bool
    var showLayerSticker: Bool = true
    var buttonStyle: CodexCardRowButtonStyle = .plain
    let onOpenCard: (String) -> Void
    let onAssignLayer: (String, CodexLayer) -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.xs) {
            CodexCardRowButton(
                card: card,
                index: index,
                colors: colors,
                showLayerSticker: showLayerSticker,
                buttonStyle: buttonStyle,
                onOpen: onOpenCard
            )
            if !isReadOnly {
                assignButton
            }
        }
    }

    @ViewBuilder
    private var assignButton: some View {
        let title = assignTitle
        switch buttonStyle {
        case .borderless:
            Button(title) {
                onAssignLayer(card.id, assignLayer)
            }
            .buttonStyle(.borderless)
            .font(.caption.weight(.semibold))
            .foregroundStyle(colors.accent)
        case .plain:
            Button(title) {
                onAssignLayer(card.id, assignLayer)
            }
            .font(.caption.weight(.semibold))
            .foregroundStyle(colors.accent)
        }
    }

    private var assignTitle: String {
        switch assignLayer {
        case .fabula: "Assign Fabula layer"
        case .sjuzhet: "Assign Sjuzhet layer"
        }
    }
}
