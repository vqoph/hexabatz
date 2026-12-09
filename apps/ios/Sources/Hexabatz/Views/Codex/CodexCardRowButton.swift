import SwiftUI

/// Button style for opening a Codex card row.
enum CodexCardRowButtonStyle {
    /// ScrollView / LazyVStack lists.
    case plain
    /// List editMode: keeps the card tappable while reorder grips show.
    case borderless
}

/// Unified open-card button wrapping `CodexWaterfallCardRow`.
struct CodexCardRowButton: View {
    let card: CodexCard
    let index: Int
    let colors: AppTheme.Palette
    var showLayerSticker: Bool = true
    var buttonStyle: CodexCardRowButtonStyle = .plain
    let onOpen: (String) -> Void

    var body: some View {
        Group {
            switch buttonStyle {
            case .plain:
                Button {
                    onOpen(card.id)
                } label: {
                    rowLabel
                }
                .buttonStyle(.plain)
            case .borderless:
                Button {
                    onOpen(card.id)
                } label: {
                    rowLabel
                }
                // `.borderless` keeps the card tappable while List editMode shows reorder grips.
                .buttonStyle(.borderless)
            }
        }
        .accessibilityLabel(Self.accessibilityLabel(for: card))
    }

    private var rowLabel: some View {
        CodexWaterfallCardRow(
            card: card,
            tiltVariant: index % 2 == 0 ? .a : .b,
            colors: colors,
            showLayerSticker: showLayerSticker
        )
    }

    static func accessibilityLabel(for card: CodexCard) -> String {
        let title = card.title.trimmingCharacters(in: .whitespacesAndNewlines)
        return title.isEmpty ? "Untitled Codex card" : title
    }
}
