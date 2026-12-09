import SwiftUI

/// Fabula narration list with native reorder handles when `canReorder` is true.
struct CodexFabulaList: View {
    let fabulaCards: [CodexCard]
    let unsetCards: [CodexCard]
    let colors: AppTheme.Palette
    let bottomInset: CGFloat
    let isReadOnly: Bool
    let canReorder: Bool
    let onOpenCard: (String) -> Void
    let onAssignLayer: (String, CodexLayer) -> Void
    let onReorder: ([String]) -> Void

    var body: some View {
        // Native List + onMove is the reliable vertical-reorder path on iOS;
        // Transferable .draggable/.dropDestination inside ScrollView/LazyVStack
        // conflicts with scrolling and tiny drop anchors never receive drops.
        return List {
            if !fabulaCards.isEmpty {
                Section {
                    ForEach(Array(fabulaCards.enumerated()), id: \.element.id) { index, card in
                        CodexCardRowButton(
                            card: card,
                            index: index,
                            colors: colors,
                            showLayerSticker: false,
                            buttonStyle: .borderless,
                            onOpen: onOpenCard
                        )
                        .listRowInsets(
                            EdgeInsets(
                                top: Spacing.sm,
                                leading: Spacing.md,
                                bottom: Spacing.sm,
                                trailing: Spacing.md
                            )
                        )
                        .listRowSeparator(.hidden)
                        .listRowBackground(Color.clear)
                    }
                    .onMove { source, destination in
                        guard canReorder else { return }
                        let ids = CodexFabulaNarration.movingIds(
                            fabulaCards.map(\.id),
                            fromOffsets: source,
                            toOffset: destination
                        )
                        onReorder(ids)
                    }
                    .moveDisabled(!canReorder)
                    .deleteDisabled(true)
                }
            }

            if !unsetCards.isEmpty {
                Section {
                    ForEach(Array(unsetCards.enumerated()), id: \.element.id) { index, card in
                        CodexUnsetLayerSection(
                            card: card,
                            index: index,
                            assignLayer: .fabula,
                            colors: colors,
                            isReadOnly: isReadOnly,
                            showLayerSticker: false,
                            buttonStyle: .borderless,
                            onOpenCard: onOpenCard,
                            onAssignLayer: onAssignLayer
                        )
                        .listRowInsets(
                            EdgeInsets(
                                top: Spacing.sm,
                                leading: Spacing.md,
                                bottom: Spacing.sm,
                                trailing: Spacing.md
                            )
                        )
                        .listRowSeparator(.hidden)
                        .listRowBackground(Color.clear)
                    }
                    .deleteDisabled(true)
                } header: {
                    Text("No layer")
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(colors.textSecondary)
                        .textCase(nil)
                }
            }
        }
        .listStyle(.plain)
        .scrollContentBackground(.hidden)
        .environment(\.editMode, .constant(canReorder && !fabulaCards.isEmpty ? .active : .inactive))
        .padding(.bottom, bottomInset)
    }
}
