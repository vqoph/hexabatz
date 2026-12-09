import Foundation
import Observation

/// Loads revision list / snapshots and builds line diffs for the history sheet.
@Observable
@MainActor
final class DocumentHistoryStore {
    var checkpoints: [DocumentRevisionCheckpoint] = []
    var selectedRevision: Int?
    var selectedBody: String?
    /// Snapshot Codex when present; `nil` while loading or on legacy envelopes.
    var selectedCodex: CodexFile?
    /// True once a snapshot response arrived (even when `codex` was omitted).
    var hasLoadedSnapshot = false
    var displayDiff: [DocumentDiffDisplayLine] = []
    var summary: DocumentDiffSummary?
    var displayCodexDiff: [DocumentDiffDisplayLine] = []
    var codexSummary: DocumentDiffSummary?
    var isLoadingList = false
    var isLoadingSnapshot = false
    var isRestoring = false
    var listError: String?
    var snapshotError: String?
    var restoreError: String?

    private var documentId: String?
    private var listGeneration = 0
    private var snapshotGeneration = 0

    func reset() {
        listGeneration += 1
        snapshotGeneration += 1
        documentId = nil
        checkpoints = []
        clearSelection()
        isLoadingList = false
        listError = nil
        restoreError = nil
    }

    /// Loads the checkpoint list when the history sheet opens.
    func open(documentId: String) async {
        self.documentId = documentId
        clearSelection()
        restoreError = nil
        await loadList()
    }

    func loadList() async {
        guard let documentId else { return }
        listGeneration += 1
        let generation = listGeneration
        isLoadingList = true
        listError = nil
        defer {
            if generation == listGeneration {
                isLoadingList = false
            }
        }

        do {
            let response = try await DocumentsAPI.listRevisions(id: documentId)
            guard generation == listGeneration else { return }
            checkpoints = response.checkpoints
        } catch {
            guard generation == listGeneration else { return }
            checkpoints = []
            listError = (error as? LocalizedError)?.errorDescription ?? error.localizedDescription
        }
    }

    /// Expands a revision (accordion) and loads its snapshot if needed.
    func select(revision: Int, currentBody: String, currentCodex: CodexFile) async {
        guard let documentId else { return }
        selectedRevision = revision
        selectedBody = nil
        selectedCodex = nil
        hasLoadedSnapshot = false
        displayDiff = []
        summary = nil
        displayCodexDiff = []
        codexSummary = nil
        snapshotError = nil
        restoreError = nil

        snapshotGeneration += 1
        let generation = snapshotGeneration
        isLoadingSnapshot = true
        defer {
            if generation == snapshotGeneration {
                isLoadingSnapshot = false
            }
        }

        do {
            let snapshot = try await DocumentsAPI.getRevision(id: documentId, revision: revision)
            guard generation == snapshotGeneration, selectedRevision == revision else { return }
            selectedBody = snapshot.body
            selectedCodex = snapshot.codex
            hasLoadedSnapshot = true
            rebuildDiff(
                selectedBody: snapshot.body,
                currentBody: currentBody,
                selectedCodex: snapshot.codex,
                currentCodex: currentCodex
            )
        } catch {
            guard generation == snapshotGeneration, selectedRevision == revision else { return }
            snapshotError = (error as? LocalizedError)?.errorDescription ?? error.localizedDescription
        }
    }

    /// Collapses the expanded revision (accordion).
    func collapse() {
        clearSelection()
        restoreError = nil
    }

    /// Recompute diffs when the live body/Codex change while a snapshot is selected.
    func refreshDiff(currentBody: String, currentCodex: CodexFile) {
        guard let selectedBody else { return }
        rebuildDiff(
            selectedBody: selectedBody,
            currentBody: currentBody,
            selectedCodex: selectedCodex,
            currentCodex: currentCodex
        )
    }

    /// Restores the selected revision into the open editor.
    /// - Returns: `true` when restore + editor reload succeeded.
    @discardableResult
    func restore(into editor: EditorStore) async -> Bool {
        guard let documentId,
              let selectedRevision,
              documentId == editor.documentId,
              !editor.isReadOnly
        else { return false }

        isRestoring = true
        restoreError = nil
        defer { isRestoring = false }

        do {
            _ = try await editor.restoreHistoryRevision(selectedRevision)
            // Refresh list so the new restore checkpoint appears.
            await loadList()
            clearSelection()
            return true
        } catch {
            restoreError = (error as? LocalizedError)?.errorDescription ?? error.localizedDescription
            return false
        }
    }

    static func label(for kind: DocumentRevisionKind) -> String {
        switch kind {
        case .manual: return "Manual"
        case .restore: return "Restored"
        case .auto: return "Auto"
        }
    }

    // MARK: - Private

    private func clearSelection() {
        snapshotGeneration += 1
        selectedRevision = nil
        selectedBody = nil
        selectedCodex = nil
        hasLoadedSnapshot = false
        displayDiff = []
        summary = nil
        displayCodexDiff = []
        codexSummary = nil
        isLoadingSnapshot = false
        snapshotError = nil
    }

    private func rebuildDiff(
        selectedBody: String,
        currentBody: String,
        selectedCodex: CodexFile?,
        currentCodex: CodexFile
    ) {
        let lines = HexabatzCoreBridge.diffLines(before: selectedBody, after: currentBody)
        summary = HexabatzCoreBridge.summarizeDiff(lines)
        displayDiff = HexabatzCoreBridge.collapseUnchangedLines(lines)

        let beforeCodex = CodexDiffText.serialize(selectedCodex)
        let afterCodex = CodexDiffText.serialize(currentCodex)
        let codexLines = HexabatzCoreBridge.diffLines(before: beforeCodex, after: afterCodex)
        codexSummary = HexabatzCoreBridge.summarizeDiff(codexLines)
        displayCodexDiff = HexabatzCoreBridge.collapseUnchangedLines(codexLines)
    }
}
