import Foundation
import SwiftUI

extension EditorStore {
    /// Marks the document dirty and schedules autosave without updating `content`.
    func markDirtyAndScheduleAutosave() {
        // Always latch dirty — keystrokes during `persistIfNeeded` must not be lost
        // just because autosave reschedule is suppressed.
        hasPendingBodyEdits = true
        guard !isFlushingForPersist else { return }
        if case .saved = saveStatus {
            applySaveStatus(.idle)
        }
        scheduleAutosave()
    }

    /// Updates floppy/cloud chrome without animating ancestor layout (caret jump guard).
    func applySaveStatus(_ status: SaveStatus) {
        var transaction = Transaction()
        transaction.disablesAnimations = true
        withTransaction(transaction) {
            saveStatus = status
        }
    }

    /// Pushes deferred document-list metadata after the editor blurs.
    func flushPendingDocumentListUpdate() {
        guard let pending = pendingDocumentListUpdate else { return }
        pendingDocumentListUpdate = nil
        document = pending
        onDocumentSaved?(pending)
    }

    func scheduleAutosave() {
        autosaveTask?.cancel()
        let delay = autosaveDelayNanoseconds
        EditorPerformanceLog.info("scheduleAutosave delayMs=\(delay / 1_000_000)")
        autosaveTask = Task { [weak self] in
            try? await Task.sleep(nanoseconds: delay)
            guard !Task.isCancelled else { return }
            await self?.persistIfNeeded(checkpointMode: .auto)
        }
    }

    func notifyEditorViewportLayoutSync() {
        // Save is background-only while editing — never poke TextKit layout mid-focus.
        guard isLiveEditorFocused?() != true else { return }
        (editorApi as? DocumentEditorController)?.syncViewportLayoutForHitTesting()
    }

    /// Persists dirty content. Autosave uses `.auto`; explicit `save()` uses `.manual`.
    func persistIfNeeded(checkpointMode: CheckpointMode = .auto) async {
        guard let documentId else { return }
        guard !isReadOnly else { return }
        if DocumentSyncEngine.shared.activeConflict?.documentId == documentId { return }

        let liveFocused = isLiveEditorFocused?() == true

        await EditorPerformanceLog.measureAsync("persistIfNeeded", logLabel: "persistIfNeeded", charCount: content.count) {
            isFlushingForPersist = true
            defer {
                isFlushingForPersist = false
                // Keystrokes during flush latched dirty without rescheduling — kick autosave now.
                if hasPendingBodyEdits {
                    scheduleAutosave()
                }
            }

            if liveFocused {
                (editorApi as? DocumentEditorController)?.cancelPendingStorePropagation()
            } else {
                editorApi?.flushPendingEdits()
            }

            let raw = liveContentForPersist?() ?? content
            let notesCopy = notes

            applySaveStatus(.saving)
            await Task.yield()

            let prepared = await Task.detached(priority: .userInitiated) {
                EditorPersistSnapshot.prepare(raw: raw, notes: notesCopy)
            }.value

            let snapshot = prepared.snapshot
            let notesSnapshot = prepared.notesSnapshot
            let notesChanged = notesSnapshot != lastSavedNotes

            if !liveFocused {
                syncEditorToPreparedSnapshot(snapshot)
            }

            if snapshot == lastSavedContent, !notesChanged {
                refreshPendingBodyEdits(
                    saved: lastSavedContent,
                    rawCaptured: raw,
                    liveFocused: liveFocused
                )
                applySaveStatus(.idle)
                notifyEditorViewportLayoutSync()
                return
            }

            let generation = saveGeneration
            conflictMessage = nil

            do {
                try await sync.persistLocalEdit(
                    documentId: documentId,
                    title: title,
                    author: author,
                    language: language,
                    documentType: documentType,
                    typography: DocumentTypography.resolve(typography).rawValue,
                    pageLayout: pageLayout.sanitizedForAPI(),
                    editorAddons: editorAddons,
                    body: snapshot,
                    notes: notesSnapshot,
                    notesDirty: notesChanged ? true : nil,
                    baseRevision: revision,
                    checkpointMode: checkpointMode
                )
                guard generation == saveGeneration else { return }
                lastSavedContent = snapshot
                lastSavedNotes = notesSnapshot
                refreshPendingBodyEdits(
                    saved: snapshot,
                    rawCaptured: raw,
                    liveFocused: liveFocused
                )
                // Local SQLite only — cloud icon waits for PUT success (`isAwaitingCloudSync`).
                var transaction = Transaction()
                transaction.disablesAnimations = true
                withTransaction(transaction) {
                    isAwaitingCloudSync = true
                    saveStatus = .saved
                }
                let updated = buildPersistedDocument(
                    documentId: documentId,
                    snapshot: snapshot,
                    notesSnapshot: notesSnapshot
                )
                if liveFocused {
                    pendingDocumentListUpdate = updated
                } else {
                    document = updated
                    onDocumentSaved?(updated)
                }
                notifyEditorViewportLayoutSync()
            } catch {
                guard generation == saveGeneration else { return }
                let message = (error as? LocalizedError)?.errorDescription ?? error.localizedDescription
                applySaveStatus(.error(message))
            }
        }
    }

    /// Recomputes `hasPendingBodyEdits` once after persist (not on every chrome body eval).
    ///
    /// While focused we skip pushing a prepared (normalize/renumber) snapshot into the
    /// UITextView — compare against `rawCaptured` so renumber alone cannot latch dirty
    /// forever and spin autosave.
    func refreshPendingBodyEdits(saved: String, rawCaptured: String, liveFocused: Bool) {
        let live = liveContentForPersist?() ?? content
        if liveFocused {
            hasPendingBodyEdits = live != rawCaptured
            return
        }
        hasPendingBodyEdits = CanonicalMarkdown.normalize(live) != saved
    }

    func syncEditorToPreparedSnapshot(_ snapshot: String) {
        if content != snapshot {
            content = snapshot
        }
        if let controller = editorApi as? DocumentEditorController {
            if controller.getMarkdown() != snapshot {
                controller.bindMarkdown(snapshot)
            }
        } else if let api = editorApi, api.getMarkdown() != snapshot {
            api.setMarkdown(snapshot)
        }
    }

    func buildPersistedDocument(
        documentId: String,
        snapshot: String,
        notesSnapshot: [DocumentNote]
    ) -> Document {
        Document(
            id: documentId,
            title: title,
            path: document?.path ?? "documents/\(documentId)",
            revision: revision,
            author: author,
            language: language,
            documentType: documentType,
            typography: typography,
            pageLayout: pageLayout,
            editorAddons: editorAddons,
            pageCount: document?.pageCount ?? 1,
            pageBreaks: document?.pageBreaks,
            bodyExcerpt: String(snapshot.prefix(200)),
            body: snapshot,
            notes: notesSnapshot,
            lastOpen: nil,
            lockedBy: document?.lockedBy,
            lockedAt: document?.lockedAt,
            lockExpiresAt: document?.lockExpiresAt,
            createdAt: document?.createdAt ?? Date(),
            updatedAt: Date()
        )
    }
}
