import Foundation

extension DocumentSyncEngine {
    // MARK: - Drain

    func drainQueue() async {
        guard !isDraining else { return }
        isDraining = true
        defer { isDraining = false }

        await EditorPerformanceLog.measureAsync("drainQueue", logLabel: "drainQueue") {
            await pullIncremental()

            while NetworkReachability.shared.isSatisfied {
                let items: [SyncQueueItem]
                do {
                    items = try await db.nextQueueItems(limit: 10)
                } catch {
                    lastError = error.localizedDescription
                    EditorPerformanceLog.info("drainQueue fetch error=\(error.localizedDescription)")
                    break
                }
                guard !items.isEmpty else { break }
                EditorPerformanceLog.info("drainQueue batchSize=\(items.count) pending=\(pendingCount)")

                var madeProgress = false
                var shouldPauseDrain = false

                for item in items {
                    if inFlightDocumentIds.contains(item.documentId) { continue }
                    if activeConflict?.documentId == item.documentId {
                        shouldPauseDrain = true
                        break
                    }
                    if resolvingDocumentIds.contains(item.documentId) {
                        shouldPauseDrain = true
                        break
                    }
                    inFlightDocumentIds.insert(item.documentId)
                    defer { inFlightDocumentIds.remove(item.documentId) }

                    do {
                        try await EditorPerformanceLog.measureAsync(
                            "syncProcess",
                            logLabel: "syncProcess",
                            extra: "op=\(item.operation.rawValue) doc=\(item.documentId.prefix(8))"
                        ) {
                            try await process(item)
                        }
                        try await db.removeQueueItem(id: item.id)
                        madeProgress = true
                    } catch let error as APIError where error.isLocked {
                        lockLostMessage =
                            error.lockHeld?.message
                            ?? "Edit lock lost — reload the document before uploading."
                        EditorPerformanceLog.info("syncProcess locked doc=\(item.documentId.prefix(8))")
                        try? await db.bumpQueueFailure(id: item.id, error: error.localizedDescription)
                        await refreshPendingCount()
                        return
                    } catch let error as APIError where error.isConflict {
                        EditorPerformanceLog.info("syncProcess conflict doc=\(item.documentId.prefix(8))")
                        try? await db.bumpQueueFailure(id: item.id, error: error.localizedDescription)
                        await refreshPendingCount()
                        return
                    } catch {
                        EditorPerformanceLog.info(
                            "syncProcess error doc=\(item.documentId.prefix(8)) \(error.localizedDescription)"
                        )
                        try? await db.bumpQueueFailure(id: item.id, error: error.localizedDescription)
                        lastError = error.localizedDescription
                        if item.attempts + 1 >= 5 {
                            shouldPauseDrain = true
                            break
                        }
                    }
                }
                await refreshPendingCount()
                if shouldPauseDrain || !madeProgress { break }
            }
            await refreshPendingCount()
        }
    }

    func process(_ item: SyncQueueItem) async throws {
        switch item.operation {
        case .put:
            try await uploadPut(documentId: item.documentId)
        case .delete:
            do {
                try await DocumentsAPI.delete(id: item.documentId)
            } catch let error as APIError {
                if case .httpStatus(let code, _) = error, code == 404 {
                    return
                }
                throw error
            }
        case .pull:
            let doc = try await DocumentsAPI.get(id: item.documentId)
            try await cacheFromServer(doc)
            onRegistryChanged?()
        }
    }

    func uploadPut(documentId: String) async throws {
        try await EditorPerformanceLog.measureAsync(
            "uploadPut",
            logLabel: "uploadPut",
            extra: "doc=\(documentId.prefix(8))"
        ) {
            let body = try await files.readContent(id: documentId)
            let notes = try await files.readNotes(id: documentId)
            let meta = try await files.readMeta(id: documentId)
            let record = try await db.getRegistry(id: documentId)
            let revision = record?.revision ?? meta?.revision ?? 1
            let title = meta?.title ?? record?.title ?? "Untitled"
            let author = meta?.author ?? record?.author
            let language = meta?.language ?? record?.language ?? "en"
            // Resolve so legacy local ids (serif/sans/…) never 400 the API @IsIn allowlist.
            let typography = DocumentTypography.resolve(
                meta?.typography ?? record?.typography
            ).rawValue
            let pageLayout = DocumentPageLayout.resolve(
                meta?.pageLayout ?? record?.pageLayout
            ).sanitizedForAPI()
            let editorAddons = DocumentEditorAddons.resolve(
                meta?.editorAddons ?? record?.editorAddons
            )

            let registryDirty = record?.dirty ?? false
            let bodyNeedsUpload = registryDirty

            do {
                if bodyNeedsUpload {
                    let checkpointMode = meta?.pendingCheckpointMode ?? .auto
                    let updated = try await DocumentsAPI.put(
                        id: documentId,
                        revision: revision,
                        PutDocumentRequest(
                            title: title,
                            author: author,
                            language: language,
                            typography: typography,
                            pageLayout: pageLayout,
                            editorAddons: editorAddons,
                            body: body,
                            notes: notes,
                            clientId: SyncClientId.current,
                            checkpointMode: checkpointMode
                        )
                    )
                    // cacheFromServer/materialize rebuilds meta without pendingCheckpointMode.
                    // Preserve codexDirty across body sync so Codex flush still runs below.
                    let codexStillDirty = (try? await files.readMeta(id: documentId))?.codexDirty ?? false
                    try await cacheFromServer(updated)
                    if codexStillDirty {
                        try await markCodexDirtyFlag(documentId: documentId, dirty: true)
                    }
                    onDocumentSynced?(updated)
                    onRegistryChanged?()
                }

                try await flushCodexIfDirty(documentId: documentId)
            } catch let error as APIError where error.isLocked {
                throw error
            } catch let error as APIError {
                guard case .conflict(let payload) = error, let payload else { throw error }
                try await handleRevisionConflict(
                    documentId: documentId,
                    localBody: body,
                    localNotes: notes,
                    notesDirty: meta?.notesDirty ?? false,
                    localRevision: revision,
                    conflict: payload
                )
                throw error
            }
        }
    }

    /// After history restore: write Codex when the envelope included it; always clear dirty.
    /// Legacy restores omit `codex` so local `codex.json` stays as the (unchanged) server head.
    func applyRestoredCodex(documentId: String, codex: CodexFile?) async throws {
        if let codex {
            try await files.writeCodex(id: documentId, codex: CodexTags.normalizeFile(codex))
        }
        try await markCodexDirtyFlag(documentId: documentId, dirty: false)
    }

    /// Uploads dirty Codex via versioned `PUT /codex` and advances local revision.
    func flushCodexIfDirty(documentId: String) async throws {
        let meta = try await files.readMeta(id: documentId)
        guard meta?.codexDirty == true else { return }
        let codex = try await files.readCodex(id: documentId)
        let record = try await db.getRegistry(id: documentId)
        let revision = record?.revision ?? meta?.revision ?? 1
        let checkpointMode = meta?.pendingCodexCheckpointMode ?? .auto
        let result = try await DocumentsAPI.putCodex(
            id: documentId,
            revision: revision,
            codex: codex,
            checkpointMode: checkpointMode
        )
        try await files.writeCodex(id: documentId, codex: result.codex)
        try await applyCodexUploadSuccess(
            documentId: documentId,
            revision: result.revision
        )
    }

    /// Clears Codex dirty/pending mode and bumps local revision after a successful putCodex.
    private func applyCodexUploadSuccess(documentId: String, revision: Int) async throws {
        if var meta = try await files.readMeta(id: documentId) {
            meta.codexDirty = false
            meta.pendingCodexCheckpointMode = nil
            meta.revision = revision
            let body = try await files.readContent(id: documentId)
            try await files.write(id: documentId, content: body, meta: meta)
        }
        if var record = try await db.getRegistry(id: documentId) {
            record.revision = revision
            try await db.upsertRegistry(record)
            onDocumentSynced?(record.asDocument())
            onRegistryChanged?()
        }
    }

    private func markCodexDirtyFlag(documentId: String, dirty: Bool) async throws {
        guard var meta = try await files.readMeta(id: documentId) else { return }
        meta.codexDirty = dirty
        if !dirty {
            meta.pendingCodexCheckpointMode = nil
        }
        let body = try await files.readContent(id: documentId)
        try await files.write(id: documentId, content: body, meta: meta)
    }

    func handleRevisionConflict(
        documentId: String,
        localBody: String,
        localNotes: [DocumentNote],
        notesDirty: Bool,
        localRevision: Int,
        conflict: DocumentRevisionConflict
    ) async throws {
        let serverDocument: Document?
        let serverBody: String
        if conflict.snapshotUrl != nil {
            serverBody = try await DocumentsAPI.raw(id: documentId)
            serverDocument = try? await DocumentsAPI.get(id: documentId)
        } else {
            let doc = try await DocumentsAPI.get(id: documentId)
            serverDocument = doc
            serverBody = doc.body ?? ""
        }

        if let merged = DocumentMerge.trivialNonOverlappingMerge(local: localBody, server: serverBody) {
            let meta = try await files.readMeta(id: documentId)
            // Conflict V1 notes: dirty local notes survive body rebase; else take server.
            let notesForRebase: [DocumentNote]
            let rebaseNotesDirty: Bool
            if notesDirty {
                notesForRebase = localNotes
                rebaseNotesDirty = true
            } else {
                notesForRebase = serverDocument?.notes ?? []
                rebaseNotesDirty = false
            }
            try await persistLocalEdit(
                documentId: documentId,
                title: meta?.title ?? "Untitled",
                author: meta?.author,
                language: meta?.language ?? "en",
                documentType: meta?.documentType ?? serverDocument?.documentType ?? "publication",
                typography: DocumentTypography.resolve(meta?.typography).rawValue,
                pageLayout: DocumentPageLayout.resolve(meta?.pageLayout),
                editorAddons: DocumentEditorAddons.resolve(
                    meta?.editorAddons ?? serverDocument?.editorAddons
                ),
                body: merged,
                notes: notesForRebase,
                notesDirty: rebaseNotesDirty,
                baseRevision: conflict.serverRevision
            )
            if var record = try await db.getRegistry(id: documentId) {
                record.revision = conflict.serverRevision
                try await db.upsertRegistry(record)
            }
            return
        }

        activeConflict = DocumentConflictState(
            documentId: documentId,
            localBody: localBody,
            serverBody: serverBody,
            localRevision: localRevision,
            serverRevision: conflict.serverRevision,
            serverUpdatedAt: SyncDateFormat.date(from: conflict.serverUpdatedAt)
        )
    }

    func refreshPendingCount() async {
        pendingCount = (try? await db.pendingQueueCount()) ?? 0
    }

    static func excerpt(_ body: String, max: Int = 2000) -> String {
        let normalized = body
            .replacingOccurrences(of: "\\s+", with: " ", options: .regularExpression)
            .trimmingCharacters(in: .whitespacesAndNewlines)
        if normalized.count <= max { return normalized }
        return String(normalized.prefix(max))
    }
}
