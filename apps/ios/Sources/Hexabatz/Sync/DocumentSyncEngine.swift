import Foundation
import Observation

/// Background uploader/downloader: enqueue on local edit, drain when LAN reachable.
/// Concurrency: document edit locks (API) + If-Match revision safety net.
/// On 409: trivial append-only auto-apply, else keep-local | keep-server.
/// On 423: surface lock lost — do not upload blindly.
@Observable
@MainActor
final class DocumentSyncEngine {
    static let shared = DocumentSyncEngine()

    var isDraining = false
    var pendingCount = 0
    var lastError: String?
    /// Active revision conflict requiring UI choice (nil when none).
    var activeConflict: DocumentConflictState?
    /// Set when PUT/upload fails because another user holds the lease.
    var lockLostMessage: String?

    let db = LocalDocumentDatabase.shared
    let files = LocalDocumentFileStore.shared
    var drainTask: Task<Void, Never>?
    var started = false
    var inFlightDocumentIds: Set<String> = []
    /// Document ids mid keep-local / keep-server — drain must not upload them.
    var resolvingDocumentIds: Set<String> = []
    /// When `requestDrain` arrives while a drain is running or uploads are suspended, run again later.
    var pendingDrain = false
    /// When true, immediate `requestDrain()` records `pendingDrain` instead of starting an upload.
    /// A background cycle still drains periodically while editing (see `uploadWhileEditingTask`).
    var uploadSuspended = false
    /// Periodic PUT while the keyboard is open — not per keystroke / per local autosave.
    var uploadWhileEditingTask: Task<Void, Never>?
    /// Spacing for background uploads during editing. Blur still flushes immediately.
    var uploadWhileEditingIntervalNanoseconds: UInt64 = 8_000_000_000
    /// Periodic inbound pull while a document editor is open (keyboard open *or* closed).
    /// SSE is primary; this catches missed events / reachability gaps.
    var openDocumentPullTask: Task<Void, Never>?
    var openDocumentPullEnabled = false
    var openDocumentPullIntervalNanoseconds: UInt64 = 5_000_000_000

    var onRegistryChanged: (() -> Void)?
    var onDocumentSynced: ((Document) -> Void)?
    /// Fired after a non-dirty remote document is pulled into the local cache (inbound safety net).
    var onRemoteDocumentPulled: ((Document) -> Void)?
    /// Fired when LAN becomes reachable again (restart the events stream, etc.).
    var onNetworkRestored: (() -> Void)?

    private init() {}

    func start() {
        guard !started else { return }
        started = true
        NetworkReachability.shared.start { [weak self] satisfied in
            if satisfied {
                self?.requestDrain()
                self?.onNetworkRestored?()
            }
        }
        requestDrain()
    }

    /// Enable/disable the open-document inbound pull cycle (independent of keyboard /
    /// `uploadSuspended`). Call when the editor opens / closes a document.
    func setOpenDocumentPullEnabled(_ enabled: Bool) {
        openDocumentPullEnabled = enabled
        if enabled {
            startOpenDocumentPullCycleIfNeeded()
            // Immediate catch-up — don't wait for the first interval tick.
            requestDrain(force: true)
        } else {
            stopOpenDocumentPullCycle()
        }
    }

    /// Gates *immediate* cloud PUT drain while the editor is first-responder / keyboard visible.
    /// Local SQLite persist still enqueues on every autosave; network drain is deferred to a
    /// periodic background cycle (~8s) so typing does not trigger a PUT per persist.
    /// Call `true` when editing begins and `false` when it ends — blur flushes immediately.
    /// Conflict/lock safety (If-Match, 409 chooser, 423 lock-lost) still applies on each drain tick.
    func setUploadSuspended(_ suspended: Bool) {
        if suspended {
            uploadSuspended = true
            startUploadWhileEditingCycleIfNeeded()
            return
        }

        // Flush on blur even if the last cycle tick already cleared `pendingDrain`
        // but the queue still has work (or a persist landed mid-drain).
        let shouldFlush = uploadSuspended && (pendingDrain || pendingCount > 0)
        uploadSuspended = false
        stopUploadWhileEditingCycle()
        if shouldFlush {
            pendingDrain = false
            requestDrain()
        }
    }

    /// - Parameter force: When true, bypass `uploadSuspended` (periodic editing cycle).
    func requestDrain(force: Bool = false) {
        if uploadSuspended && !force {
            pendingDrain = true
            return
        }
        guard NetworkReachability.shared.isSatisfied else {
            pendingDrain = true
            return
        }
        if drainTask != nil {
            pendingDrain = true
            return
        }
        pendingDrain = false
        drainTask = Task { [weak self] in
            await self?.drainQueue()
            guard let self else { return }
            self.drainTask = nil
            if self.pendingDrain {
                self.pendingDrain = false
                // Still editing: do not chain immediately — wait for the next cycle tick or blur.
                if self.uploadSuspended {
                    self.pendingDrain = true
                } else {
                    self.requestDrain()
                }
            }
        }
    }

    func isUploading(documentId: String) -> Bool {
        inFlightDocumentIds.contains(documentId)
    }

    private func startUploadWhileEditingCycleIfNeeded() {
        guard uploadWhileEditingTask == nil else { return }
        let interval = uploadWhileEditingIntervalNanoseconds
        uploadWhileEditingTask = Task { [weak self] in
            while !Task.isCancelled {
                try? await Task.sleep(nanoseconds: interval)
                guard let self, !Task.isCancelled else { return }
                guard self.uploadSuspended else { return }
                // Upload path while typing. Inbound while the doc is open is owned by
                // `openDocumentPullTask` (also runs with keyboard closed).
                guard self.pendingDrain || self.pendingCount > 0 else { continue }
                self.requestDrain(force: true)
            }
        }
    }

    private func stopUploadWhileEditingCycle() {
        uploadWhileEditingTask?.cancel()
        uploadWhileEditingTask = nil
    }

    private func startOpenDocumentPullCycleIfNeeded() {
        guard openDocumentPullTask == nil else { return }
        let interval = openDocumentPullIntervalNanoseconds
        openDocumentPullTask = Task { [weak self] in
            while !Task.isCancelled {
                try? await Task.sleep(nanoseconds: interval)
                guard let self, !Task.isCancelled else { return }
                guard self.openDocumentPullEnabled else { return }
                // pullIncremental inside drainQueue applies peer bodies via onRemoteDocumentPulled.
                self.requestDrain(force: true)
            }
        }
    }

    private func stopOpenDocumentPullCycle() {
        openDocumentPullTask?.cancel()
        openDocumentPullTask = nil
    }

    /// Persist local edit and enqueue a single-flight put for this document.
    /// - Parameters:
    ///   - notes: When non-nil, writes `notes.json`. When nil, leaves existing notes on disk.
    ///   - notesDirty: When non-nil, sets meta flag for Conflict V1. When nil, preserves existing meta.
    ///   - checkpointMode: Autosave uses `.auto`; explicit save uses `.manual`. Coalesced onto
    ///     `LocalDocumentMeta.pendingCheckpointMode` (`manual` wins) for the next PUT.
    func persistLocalEdit(
        documentId: String,
        title: String,
        author: String?,
        language: String,
        documentType: String = "publication",
        typography: String,
        pageLayout: DocumentPageLayout,
        editorAddons: DocumentEditorAddons,
        body: String,
        notes: [DocumentNote]? = nil,
        notesDirty: Bool? = nil,
        baseRevision: Int,
        checkpointMode: CheckpointMode = .auto
    ) async throws {
        let now = Date()
        let excerpt = Self.excerpt(body)
        let existingMeta = try await files.readMeta(id: documentId)
        let resolvedNotesDirty = notesDirty ?? (existingMeta?.notesDirty ?? false)
        let resolvedCodexDirty = existingMeta?.codexDirty ?? false
        let resolvedCodexCheckpointMode = existingMeta?.pendingCodexCheckpointMode
        let resolvedDocumentType = documentType.isEmpty
            ? (existingMeta?.documentType ?? "publication")
            : documentType
        let pendingCheckpointMode = CheckpointMode.coalescePending(
            existing: existingMeta?.pendingCheckpointMode,
            incoming: checkpointMode
        )
        let meta = LocalDocumentMeta(
            id: documentId,
            title: title,
            revision: baseRevision,
            updatedAt: SyncDateFormat.string(from: now),
            author: author,
            language: language,
            documentType: resolvedDocumentType,
            typography: typography,
            pageLayout: pageLayout.sanitizedForAPI(),
            editorAddons: editorAddons,
            clientId: SyncClientId.current,
            notesDirty: resolvedNotesDirty,
            codexDirty: resolvedCodexDirty,
            pendingCheckpointMode: pendingCheckpointMode,
            pendingCodexCheckpointMode: resolvedCodexCheckpointMode
        )
        try await files.write(id: documentId, content: body, meta: meta)
        if let notes {
            try await files.writeNotes(id: documentId, notes: notes)
        }

        let existing = try await db.getRegistry(id: documentId)
        let record = LocalDocumentRecord(
            id: documentId,
            title: title,
            path: existing?.path ?? "documents/\(documentId)",
            revision: baseRevision,
            author: author,
            language: language,
            documentType: resolvedDocumentType,
            typography: typography,
            pageLayout: pageLayout.sanitizedForAPI(),
            editorAddons: editorAddons,
            bodyExcerpt: excerpt,
            hasListThumbnail: existing?.hasListThumbnail ?? false,
            listThumbnailLightUrl: existing?.listThumbnailLightUrl,
            listThumbnailDarkUrl: existing?.listThumbnailDarkUrl,
            listPreviewInputHash: existing?.listPreviewInputHash,
            clientId: SyncClientId.current,
            serverUpdatedAt: existing?.serverUpdatedAt,
            localUpdatedAt: now,
            dirty: true,
            createdAt: existing?.createdAt ?? now,
            updatedAt: now
        )
        try await db.upsertRegistry(record)
        try await db.enqueuePut(documentId: documentId)
        await refreshPendingCount()
        requestDrain()
    }

    /// Persist Codex sidecar locally and enqueue a put so drain can call `putCodex`.
    /// - Parameter checkpointMode: Autosave uses `.auto`; explicit save uses `.manual`.
    ///   Coalesced onto `LocalDocumentMeta.pendingCodexCheckpointMode` (`manual` wins).
    func persistLocalCodex(
        documentId: String,
        codex: CodexFile,
        checkpointMode: CheckpointMode = .auto
    ) async throws {
        try await files.writeCodex(id: documentId, codex: codex)
        guard var meta = try await files.readMeta(id: documentId) else {
            // No meta yet — still write dirty flag once content exists.
            return
        }
        meta.codexDirty = true
        meta.pendingCodexCheckpointMode = CheckpointMode.coalescePending(
            existing: meta.pendingCodexCheckpointMode,
            incoming: checkpointMode
        )
        let body = try await files.readContent(id: documentId)
        try await files.write(id: documentId, content: body, meta: meta)
        try await db.enqueuePut(documentId: documentId)
        await refreshPendingCount()
        requestDrain()
    }

    /// Clear the local `codexDirty` flag after a successful `putCodex`.
    func clearCodexDirty(documentId: String) async throws {
        guard var meta = try await files.readMeta(id: documentId) else { return }
        guard meta.codexDirty == true else { return }
        meta.codexDirty = false
        let body = try await files.readContent(id: documentId)
        try await files.write(id: documentId, content: body, meta: meta)
    }

    func cacheFromServer(_ document: Document) async throws {
        try await files.materialize(document, clientId: SyncClientId.current)
        let now = Date()
        let record = LocalDocumentRecord(
            id: document.id,
            title: document.title,
            path: document.path,
            revision: document.revision,
            author: document.author,
            language: document.language,
            documentType: document.documentType,
            typography: document.typography,
            pageLayout: document.pageLayout,
            editorAddons: document.editorAddons,
            bodyExcerpt: document.bodyExcerpt ?? Self.excerpt(document.body ?? ""),
            hasListThumbnail: document.hasListThumbnail,
            listThumbnailLightUrl: document.listThumbnailLightUrl,
            listThumbnailDarkUrl: document.listThumbnailDarkUrl,
            listPreviewInputHash: nil,
            clientId: SyncClientId.current,
            serverUpdatedAt: document.updatedAt,
            localUpdatedAt: now,
            dirty: false,
            createdAt: document.createdAt,
            updatedAt: document.updatedAt
        )
        try await db.upsertRegistry(record)
    }

    func enqueueDelete(documentId: String) async throws {
        try await files.delete(id: documentId)
        try await db.deleteRegistry(id: documentId)
        try await db.enqueueDelete(documentId: documentId)
        await refreshPendingCount()
        requestDrain()
    }

    func resetLocalStore() async throws {
        drainTask?.cancel()
        drainTask = nil
        stopUploadWhileEditingCycle()
        stopOpenDocumentPullCycle()
        openDocumentPullEnabled = false
        uploadSuspended = false
        pendingDrain = false
        inFlightDocumentIds.removeAll()
        resolvingDocumentIds.removeAll()
        activeConflict = nil
        lockLostMessage = nil
        await db.close()
        try LocalDocumentPaths.wipeAllLocalData()
        try await db.resetConnection()
        pendingCount = 0
    }

    func pullIncremental() async {
        guard NetworkReachability.shared.isSatisfied else { return }
        do {
            let since = try await db.getSyncCursor()
            let remote = try await DocumentsAPI.list(since: since)
            var maxUpdated: Date?
            var pulled: [Document] = []
            for doc in remote {
                if let local = try await db.getRegistry(id: doc.id), local.dirty {
                    // Never overwrite dirty local without an explicit conflict resolve.
                    continue
                }
                let full = try await DocumentsAPI.get(id: doc.id)
                try await cacheFromServer(full)
                pulled.append(full)
                if maxUpdated == nil || doc.updatedAt > (maxUpdated ?? .distantPast) {
                    maxUpdated = doc.updatedAt
                }
            }
            if let maxUpdated {
                try await db.setSyncCursor(SyncDateFormat.string(from: maxUpdated))
            }
            onRegistryChanged?()
            for full in pulled {
                onRemoteDocumentPulled?(full)
            }
        } catch {
            lastError = error.localizedDescription
        }
    }
}
