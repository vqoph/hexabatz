import SwiftUI

/// Full-screen Codex panel (mobile waterfall with post-it tiles — no mindmap canvas).
struct DocumentCodexPanel: View {
    @Bindable var store: EditorStore
    var onClose: () -> Void

    @Environment(\.colorScheme) private var colorScheme
    @Bindable private var syncEngine = DocumentSyncEngine.shared
    @State private var searchQuery = ""
    @State private var navigationPath = NavigationPath()
    @State private var browseMode: CodexBrowseMode = .all

    var body: some View {
        let colors = AppTheme.palette(for: colorScheme)
        let documentId = store.documentId

        NavigationStack(path: $navigationPath) {
            waterfall(colors: colors)
                .navigationTitle("Codex")
                .navigationBarTitleDisplayMode(.inline)
                .toolbar {
                    ToolbarItem(placement: .cancellationAction) {
                        Button("Close", action: onClose)
                    }
                    ToolbarItem(placement: .primaryAction) {
                        CloudSyncButton(
                            status: store.codexSaveStatus,
                            hasUnsavedChanges: store.hasUnsavedCodexChanges,
                            isAwaitingCloudSync: store.isAwaitingCloudSync,
                            isUploading: documentId.map { syncEngine.isUploading(documentId: $0) } ?? false,
                            isInteractionEnabled: !store.isReadOnly,
                            colors: colors,
                            onSync: {
                                Task { await store.saveCodex() }
                            }
                        )
                    }
                }
                .navigationDestination(for: String.self) { cardId in
                    if let card = store.codex.cards.first(where: { $0.id == cardId }) {
                        CodexCardEditorView(
                            store: store,
                            cardId: card.id,
                            colors: colors
                        )
                    } else {
                        ContentUnavailableView {
                            Label {
                                Text("Card removed")
                            } icon: {
                                AppIcon(name: .stickyNote, size: 40)
                            }
                        } description: {
                            Text("This Codex card no longer exists.")
                        }
                    }
                }
        }
        .onChange(of: store.activeCodexCardId) { _, newId in
            // Keep NavigationStack in sync when the store closes the card (e.g. delete).
            if newId == nil, !navigationPath.isEmpty {
                navigationPath = NavigationPath()
            }
        }
    }

    @ViewBuilder
    private func waterfall(colors: AppTheme.Palette) -> some View {
        let cards: [CodexCard] = switch browseMode {
        case .all:
            store.filteredCodexCards
        case .fabulaNarration:
            store.filteredFabulaNarrationCards
        case .sjuzhetNarration:
            store.filteredSjuzhetNarrationCards
        }
        let canAddNote = !store.isReadOnly
        let canReorderFabula = canAddNote
            && browseMode == .fabulaNarration
            && searchQuery.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
        let bottomInset: CGFloat = canAddNote ? 72 : 0
        let isSearching = !searchQuery.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty

        ZStack(alignment: .bottomTrailing) {
            VStack(spacing: 0) {
                CodexBrowseHeader(
                    searchQuery: $searchQuery,
                    browseMode: $browseMode,
                    colors: colors,
                    canReorder: canReorderFabula,
                    isReadOnly: store.isReadOnly
                )

                if cards.isEmpty {
                    CodexEmptyState(
                        browseMode: browseMode,
                        isSearching: isSearching,
                        isReadOnly: store.isReadOnly,
                        colors: colors
                    )
                } else {
                    switch browseMode {
                    case .all:
                        CodexAllCardsList(
                            cards: cards,
                            colors: colors,
                            bottomInset: bottomInset,
                            onOpenCard: openCodexCard
                        )
                    case .fabulaNarration:
                        CodexFabulaList(
                            fabulaCards: store.filteredFabulaLayerCards,
                            unsetCards: store.filteredFabulaUnsetCards,
                            colors: colors,
                            bottomInset: bottomInset,
                            isReadOnly: store.isReadOnly,
                            canReorder: canReorderFabula,
                            onOpenCard: openCodexCard,
                            onAssignLayer: assignLayer,
                            onReorder: { store.reorderFabulaNarration(orderedMemberIds: $0) }
                        )
                    case .sjuzhetNarration:
                        CodexSjuzhetList(
                            sjuzhetCards: store.filteredSjuzhetLayerCards,
                            unsetCards: store.filteredSjuzhetUnsetCards,
                            colors: colors,
                            bottomInset: bottomInset,
                            isReadOnly: store.isReadOnly,
                            onOpenCard: openCodexCard,
                            onAssignLayer: assignLayer
                        )
                    }
                }
            }

            if canAddNote {
                CodexAddNoteFab(
                    colors: colors,
                    defaultLayer: browseMode.defaultLayer,
                    onCreate: { layer in
                        if let id = store.createCodexCard(defaultLayer: layer) {
                            navigationPath.append(id)
                        }
                    }
                )
                .padding(.trailing, Spacing.lg)
                .padding(.bottom, Spacing.lg)
            }
        }
        .background(colors.background.ignoresSafeArea())
        .onChange(of: searchQuery) { _, newValue in
            store.setCodexSearchQuery(newValue)
        }
        .onAppear {
            store.setCodexSearchQuery(searchQuery)
        }
        .onDisappear {
            store.resetCodexSearch()
        }
    }

    private func openCodexCard(id: String) {
        store.openCodexCard(id: id)
        navigationPath.append(id)
    }

    private func assignLayer(id: String, layer: CodexLayer) {
        store.updateCodexCard(id: id, patch: CodexCardPatch(layer: layer))
    }
}
