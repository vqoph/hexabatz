import Foundation

extension EditorStore {
    // MARK: - Codex panel

    var canHaveCodex: Bool {
        HexabatzCoreBridge.canDocumentHaveCodex(documentType: documentType)
    }

    var hasUnsavedCodexChanges: Bool {
        codex != lastSavedCodex
    }

    var sortedCodexCards: [CodexCard] {
        cards(for: codexViews.allIds)
    }

    var sortedFabulaNarrationCards: [CodexCard] {
        cards(for: codexViews.fabulaIds)
    }

    var sortedSjuzhetNarrationCards: [CodexCard] {
        cards(for: codexViews.sjuzhetIds)
    }

    /// Filtered by debounced search match ids (empty query → full cached order).
    var filteredCodexCards: [CodexCard] {
        cards(for: filteredIds(codexViews.allIds))
    }

    var filteredFabulaNarrationCards: [CodexCard] {
        cards(for: filteredIds(codexViews.fabulaIds))
    }

    var filteredSjuzhetNarrationCards: [CodexCard] {
        cards(for: filteredIds(codexViews.sjuzhetIds))
    }

    var filteredFabulaLayerCards: [CodexCard] {
        cards(for: filteredIds(codexViews.fabulaLayerIds))
    }

    var filteredFabulaUnsetCards: [CodexCard] {
        cards(for: filteredIds(codexViews.fabulaUnsetIds))
    }

    var filteredSjuzhetLayerCards: [CodexCard] {
        cards(for: filteredIds(codexViews.sjuzhetLayerIds))
    }

    var filteredSjuzhetUnsetCards: [CodexCard] {
        cards(for: filteredIds(codexViews.sjuzhetUnsetIds))
    }

    func openCodexPanel() {
        guard canHaveCodex else { return }
        isCodexPanelPresented = true
        activeCodexCardId = nil
    }

    func closeCodexPanel() {
        closeCodexCard()
        isCodexPanelPresented = false
        resetCodexSearch()
    }

    func openCodexCard(id: String) {
        activeCodexCardId = id
    }

    /// Dismisses the active card editor; deletes the card when it has no content.
    func closeCodexCard() {
        guard let id = activeCodexCardId else { return }
        if let card = codex.cards.first(where: { $0.id == id }), card.isEmptyOfContent {
            deleteCodexCard(id: id)
            return
        }
        activeCodexCardId = nil
    }

    var activeCodexCard: CodexCard? {
        guard let activeCodexCardId else { return nil }
        return codex.cards.first { $0.id == activeCodexCardId }
    }

    // MARK: - Search (debounced ids)

    /// Updates the search query; empty clears match ids immediately, otherwise debounces FFI filter.
    func setCodexSearchQuery(_ query: String) {
        codexSearchQuery = query
        let trimmed = query.trimmingCharacters(in: .whitespacesAndNewlines)
        if trimmed.isEmpty {
            cancelCodexSearch()
            codexSearchMatchIds = nil
            return
        }
        scheduleCodexSearch()
    }

    /// Runs the search immediately, bypassing the debounce.
    func applyCodexSearchQueryNow(_ query: String) {
        codexSearchQuery = query
        cancelCodexSearch()
        let trimmed = query.trimmingCharacters(in: .whitespacesAndNewlines)
        if trimmed.isEmpty {
            codexSearchMatchIds = nil
            return
        }
        codexSearchMatchIds = Set(HexabatzCoreBridge.filterCodexCardIds(cards: codex.cards, query: trimmed))
    }

    func refreshCodexViews() {
        codexViews = HexabatzCoreBridge.computeCodexViews(from: codex.cards)
        codexCardsById = Dictionary(codex.cards.map { ($0.id, $0) }, uniquingKeysWith: { _, last in last })
        let trimmed = codexSearchQuery.trimmingCharacters(in: .whitespacesAndNewlines)
        if trimmed.isEmpty {
            codexSearchMatchIds = nil
        } else {
            // Card body/title edits must refresh matches without waiting for another keystroke.
            codexSearchMatchIds = Set(HexabatzCoreBridge.filterCodexCardIds(cards: codex.cards, query: trimmed))
        }
    }

    func resetCodexSearch() {
        cancelCodexSearch()
        codexSearchQuery = ""
        codexSearchMatchIds = nil
    }

    private func scheduleCodexSearch() {
        cancelCodexSearch()
        let delay = codexSearchDebounceNanoseconds
        let query = codexSearchQuery
        codexSearchTask = Task { @MainActor [weak self] in
            try? await Task.sleep(nanoseconds: delay)
            guard !Task.isCancelled else { return }
            guard let self else { return }
            guard self.codexSearchQuery == query else { return }
            let trimmed = query.trimmingCharacters(in: .whitespacesAndNewlines)
            if trimmed.isEmpty {
                self.codexSearchMatchIds = nil
            } else {
                self.codexSearchMatchIds = Set(
                    HexabatzCoreBridge.filterCodexCardIds(cards: self.codex.cards, query: trimmed)
                )
            }
        }
    }

    private func cancelCodexSearch() {
        codexSearchTask?.cancel()
        codexSearchTask = nil
    }

    private func filteredIds(_ ordered: [String]) -> [String] {
        guard let matchIds = codexSearchMatchIds else { return ordered }
        return ordered.filter(matchIds.contains)
    }

    private func cards(for ids: [String]) -> [CodexCard] {
        ids.compactMap { codexCardsById[$0] }
    }

    // MARK: - Codex CRUD

    /// Creates a new card; preserves existing relations/positions. Returns the new id.
    @discardableResult
    func createCodexCard(defaultLayer: CodexLayer? = nil) -> String? {
        guard documentId != nil, !isReadOnly, canHaveCodex else { return nil }
        let id = UUID().uuidString.lowercased()
        let now = Date()
        let maxOrder = codex.cards.compactMap(\.order).max() ?? -1
        let fabulaOrder: Int? = defaultLayer == .fabula
            ? CodexFabulaNarration.nextOrder(in: codex.cards)
            : nil
        let card = CodexCard(
            id: id,
            title: "",
            body: "",
            kind: nil,
            layer: defaultLayer,
            tags: nil,
            position: nil,
            order: maxOrder + 1,
            fabulaOrder: fabulaOrder,
            createdAt: now,
            updatedAt: now
        )
        var next = codex
        next.cards.append(card)
        applyCodex(next)
        activeCodexCardId = id
        return id
    }

    /// Patches waterfall fields only — `position` / `order` / `relations` stay unless provided.
    func updateCodexCard(id: String, patch: CodexCardPatch) {
        guard documentId != nil, !isReadOnly, canHaveCodex else { return }
        let now = Date()
        var next = codex
        let existing = codex.cards
        next.cards = next.cards.map { card in
            guard card.id == id else { return card }
            var updated = card
            if let title = patch.title { updated.title = title }
            if let body = patch.body { updated.body = body }
            let layerChanged = patch.clearLayer || patch.layer != nil
            if patch.clearLayer {
                updated.layer = nil
            } else if let layer = patch.layer {
                updated.layer = layer
            }
            if updated.layer == .sjuzhet {
                updated.fabulaOrder = nil
            } else if patch.layer == .fabula, updated.fabulaOrder == nil {
                updated.fabulaOrder = CodexFabulaNarration.nextOrder(in: existing)
            }
            if let tags = patch.tags {
                updated.tags = tags
                updated = CodexTags.normalizeCard(updated)
            }
            if let color = patch.color {
                updated.color = CodexCardColor.isValid(color, for: updated.layer)
                    ? color
                    : .yellowDefault
            } else if layerChanged {
                updated.color = CodexCardColor.afterLayerChange(updated.color, layer: updated.layer)
            }
            updated.updatedAt = now
            return updated
        }
        applyCodex(next)
    }

    func reorderFabulaNarration(orderedMemberIds: [String]) {
        guard documentId != nil, !isReadOnly, canHaveCodex else { return }
        var next = codex
        next.cards = CodexFabulaNarration.reorder(
            cards: next.cards,
            orderedFabulaLayerIds: orderedMemberIds
        )
        applyCodex(next)
    }

    func deleteCodexCard(id: String) {
        guard documentId != nil, !isReadOnly, canHaveCodex else { return }
        var next = codex
        next.cards = next.cards.filter { $0.id != id }
        next.relations = next.relations.filter { $0.sourceId != id && $0.targetId != id }
        applyCodex(next)
        if activeCodexCardId == id {
            activeCodexCardId = nil
        }
    }

    /// Fetches tag suggestions for the card being edited (uses draft fields when provided).
    /// On failure (e.g. new card not yet on the server), flushes dirty Codex once and retries.
    /// Falls back to local document tags when offline or the API still fails.
    func suggestCodexTags(
        cardId: String,
        title: String? = nil,
        body: String? = nil,
        tags: [String]? = nil
    ) async -> [SuggestedCodexTag] {
        guard let documentId, canHaveCodex else { return [] }
        let draftTags = tags ?? codex.cards.first(where: { $0.id == cardId })?.tags ?? []
        let request = SuggestCodexTagsRequest(
            cardId: cardId,
            title: title,
            body: body,
            tags: tags,
            kind: nil
        )

        if NetworkReachability.shared.isSatisfied {
            do {
                let response = try await DocumentsAPI.suggestCodexTags(id: documentId, request)
                return CodexTags.orderSuggested(response.suggestions)
            } catch {
                // New / unsynced cards: server requires cardId in the Codex file store.
                do {
                    if hasUnsavedCodexChanges {
                        await persistCodexIfNeeded()
                    }
                    try await sync.flushCodexIfDirty(documentId: documentId)
                    let response = try await DocumentsAPI.suggestCodexTags(id: documentId, request)
                    return CodexTags.orderSuggested(response.suggestions)
                } catch {
                    // Fall through to local document tags.
                }
            }
        }

        return CodexTags.localDocumentSuggestions(from: codex.cards, excluding: draftTags)
    }

    /// Immediate Codex flush (manual save from Codex chrome).
    func saveCodex() async {
        guard !isReadOnly, canHaveCodex else { return }
        cancelCodexAutosave()
        await persistCodexIfNeeded(checkpointMode: .manual)
    }

    // MARK: - Load / persist

    func loadCodexForOpenDocument() async {
        guard let documentId, canHaveCodex else {
            codex = .empty
            lastSavedCodex = .empty
            return
        }

        // Local first.
        if let local = try? await files.readCodex(id: documentId) {
            codex = local
            lastSavedCodex = local
        } else {
            codex = .empty
            lastSavedCodex = .empty
        }

        // Refresh from server when online and local Codex is clean.
        guard NetworkReachability.shared.isSatisfied else { return }
        let meta = try? await files.readMeta(id: documentId)
        if meta?.codexDirty == true { return }

        do {
            let remote = try await DocumentsAPI.getCodex(id: documentId)
            let normalized = CodexTags.normalizeFile(remote)
            try? await files.writeCodex(id: documentId, codex: normalized)
            guard self.documentId == documentId else { return }
            // Don't clobber unsaved edits that landed while fetching.
            if hasUnsavedCodexChanges { return }
            codex = normalized
            lastSavedCodex = normalized
        } catch {
            // Keep local copy.
        }
    }

    private func applyCodex(_ next: CodexFile) {
        codex = CodexTags.normalizeFile(next)
        scheduleCodexAutosave()
    }

    private func scheduleCodexAutosave() {
        cancelCodexAutosave()
        if case .saved = codexSaveStatus {
            codexSaveStatus = .idle
        }
        let delay = codexAutosaveDelayNanoseconds
        codexAutosaveTask = Task { [weak self] in
            try? await Task.sleep(nanoseconds: delay)
            guard !Task.isCancelled else { return }
            await self?.persistCodexIfNeeded(checkpointMode: .auto)
        }
    }

    func cancelCodexAutosave() {
        codexAutosaveTask?.cancel()
        codexAutosaveTask = nil
    }

    private func persistCodexIfNeeded(checkpointMode: CheckpointMode = .auto) async {
        guard let documentId else { return }
        guard !isReadOnly, canHaveCodex else { return }
        let snapshot = CodexTags.normalizeFile(codex)
        guard snapshot != lastSavedCodex else { return }

        codexSaveStatus = .saving
        do {
            try await sync.persistLocalCodex(
                documentId: documentId,
                codex: snapshot,
                checkpointMode: checkpointMode
            )
            lastSavedCodex = snapshot
            codex = snapshot
            // Optimistic local clean; drain still uploads when online.
            isAwaitingCloudSync = true
            codexSaveStatus = .saved
        } catch {
            let message = (error as? LocalizedError)?.errorDescription ?? error.localizedDescription
            codexSaveStatus = .error(message)
        }
    }
}

/// Field patch for waterfall card edits (does not touch position/order unless set).
struct CodexCardPatch: Equatable, Sendable {
    var title: String?
    var body: String?
    var layer: CodexLayer?
    /// When true, clears `layer` (unset). Takes precedence over `layer`.
    var clearLayer: Bool = false
    var tags: [String]?
    /// When set, updates card color (validated against the resulting layer).
    var color: CodexCardColor?
}
