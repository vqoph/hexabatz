import SwiftUI

/// Card editor pushed from the Codex waterfall (title, tags, layer, markdown body).
struct CodexCardEditorView: View {
    @Bindable var store: EditorStore
    let cardId: String
    var colors: AppTheme.Palette

    @Environment(\.dismiss) private var dismiss
    @State private var titleDraft = ""
    @State private var bodyDraft = ""
    @State private var tagsDraft: [String] = []
    @State private var layerDraft: CodexLayer?
    @State private var colorDraft: CodexCardColor = .yellow
    @State private var tagInput = ""
    @State private var suggestions: [SuggestedCodexTag] = []
    @State private var isLoadingSuggestions = false
    @State private var showDeleteConfirm = false

    private var isReadOnly: Bool { store.isReadOnly }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: Spacing.lg) {
                titleField
                CodexCardTagsEditor(
                    tags: $tagsDraft,
                    tagInput: $tagInput,
                    suggestions: suggestions,
                    isLoadingSuggestions: isLoadingSuggestions,
                    isReadOnly: isReadOnly,
                    colors: colors,
                    onCommit: scheduleCommit
                )
                CodexCardLayerPicker(
                    layer: layerBinding,
                    isReadOnly: isReadOnly,
                    colors: colors
                )
                CodexCardColorPicker(
                    layer: layerDraft,
                    color: $colorDraft,
                    isReadOnly: isReadOnly,
                    colors: colors,
                    onCommit: scheduleCommit
                )
                bodyEditor
                if !isReadOnly {
                    MTButton(
                        title: "Delete card",
                        style: .danger,
                        colors: colors,
                        action: { showDeleteConfirm = true }
                    )
                }
            }
            .padding(Spacing.lg)
        }
        .background(colors.background.ignoresSafeArea())
        .navigationTitle("Edit card")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .confirmationAction) {
                if !isReadOnly {
                    Button("Done") {
                        commitDrafts()
                        store.closeCodexCard()
                        dismiss()
                    }
                }
            }
        }
        .onAppear(perform: loadFromStore)
        .onChange(of: cardId) { _, _ in loadFromStore() }
        .onDisappear {
            if !isReadOnly {
                commitDrafts()
            }
            if store.activeCodexCardId == cardId {
                store.closeCodexCard()
            }
        }
        .alert("Delete this card?", isPresented: $showDeleteConfirm) {
            Button("Delete", role: .destructive) {
                store.deleteCodexCard(id: cardId)
                dismiss()
            }
            Button("Cancel", role: .cancel) {}
        } message: {
            Text("Relations linked to this card will also be removed.")
        }
        .task(id: suggestionTaskKey) {
            await refreshSuggestions()
        }
    }

    /// Debounced like web `CodexTagCombobox` (draft title/body/tags, not the search query).
    private var suggestionTaskKey: String {
        "\(cardId)|\(titleDraft)|\(bodyDraft)|\(tagsDraft.joined(separator: ","))"
    }

    private var titleField: some View {
        VStack(alignment: .leading, spacing: Spacing.xs) {
            Text("Title")
                .font(.caption.weight(.semibold))
                .foregroundStyle(colors.textSecondary)
            TextField("Card title", text: $titleDraft)
                .textFieldStyle(.plain)
                .padding(Spacing.md)
                .background(colors.surfaceElevated)
                .clipShape(RoundedRectangle(cornerRadius: Radius.md, style: .continuous))
                .overlay {
                    RoundedRectangle(cornerRadius: Radius.md, style: .continuous)
                        .stroke(colors.border, lineWidth: 1)
                }
                .disabled(isReadOnly)
                .onChange(of: titleDraft) { _, _ in
                    scheduleCommit()
                }
        }
    }

    /// Layer change also remaps color via `CodexCardColor.afterLayerChange`, then autosaves.
    private var layerBinding: Binding<CodexLayer?> {
        Binding(
            get: { layerDraft },
            set: { newValue in
                layerDraft = newValue
                colorDraft = CodexCardColor.afterLayerChange(colorDraft, layer: newValue)
                scheduleCommit()
            }
        )
    }

    private var bodyEditor: some View {
        VStack(alignment: .leading, spacing: Spacing.xs) {
            Text("Body")
                .font(.caption.weight(.semibold))
                .foregroundStyle(colors.textSecondary)
            TextEditor(text: $bodyDraft)
                .font(.body)
                .scrollContentBackground(.hidden)
                .padding(Spacing.sm)
                .frame(minHeight: 220)
                .background(colors.surfaceElevated)
                .clipShape(RoundedRectangle(cornerRadius: Radius.md, style: .continuous))
                .overlay {
                    RoundedRectangle(cornerRadius: Radius.md, style: .continuous)
                        .stroke(colors.border, lineWidth: 1)
                }
                .disabled(isReadOnly)
                .accessibilityLabel("Card body")
                .onChange(of: bodyDraft) { _, _ in
                    scheduleCommit()
                }
        }
    }

    private func loadFromStore() {
        guard let card = store.codex.cards.first(where: { $0.id == cardId }) else { return }
        titleDraft = card.title
        bodyDraft = card.body
        tagsDraft = card.tags ?? []
        layerDraft = card.layer
        colorDraft = CodexCardColor.resolve(card.color)
    }

    private func scheduleCommit() {
        // Live patch so autosave picks up drafts; relations/position untouched.
        commitDrafts()
    }

    private func commitDrafts() {
        guard !isReadOnly else { return }
        var patch = CodexCardPatch(
            title: titleDraft,
            body: bodyDraft,
            tags: tagsDraft,
            color: colorDraft
        )
        if let layerDraft {
            patch.layer = layerDraft
        } else {
            patch.clearLayer = true
        }
        store.updateCodexCard(id: cardId, patch: patch)
    }

    private func refreshSuggestions() async {
        guard !isReadOnly else { return }
        // Debounce like web (300ms) before hitting the network; keep prior chips visible.
        try? await Task.sleep(nanoseconds: 300_000_000)
        guard !Task.isCancelled else { return }
        isLoadingSuggestions = true
        defer { isLoadingSuggestions = false }
        let result = await store.suggestCodexTags(
            cardId: cardId,
            title: titleDraft,
            body: bodyDraft,
            tags: tagsDraft
        )
        guard !Task.isCancelled else { return }
        let existing = Set(tagsDraft.map(CodexTags.tagKey))
        suggestions = CodexTags.orderSuggested(
            result.filter { !existing.contains(CodexTags.tagKey($0.label)) }
        )
    }
}
