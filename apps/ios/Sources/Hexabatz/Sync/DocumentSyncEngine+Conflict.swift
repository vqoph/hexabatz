import Foundation

extension DocumentSyncEngine {
    // MARK: - Conflict

    func resolveConflictKeepLocal(_ conflict: DocumentConflictState) async {
        resolvingDocumentIds.insert(conflict.documentId)
        defer {
            resolvingDocumentIds.remove(conflict.documentId)
            // Ensure a drain runs after we leave the resolving window.
            requestDrain()
        }

        // Drop stale puts first while still marked resolving (drain skips this id).
        do {
            try await db.removePuts(for: conflict.documentId)
        } catch {
            lastError = error.localizedDescription
        }

        do {
            let meta = try await files.readMeta(id: conflict.documentId)
            let record = try await db.getRegistry(id: conflict.documentId)
            try await persistLocalEdit(
                documentId: conflict.documentId,
                title: meta?.title ?? "Untitled",
                author: meta?.author,
                language: meta?.language ?? "en",
                documentType: meta?.documentType ?? "publication",
                typography: DocumentTypography.resolve(meta?.typography).rawValue,
                pageLayout: DocumentPageLayout.resolve(meta?.pageLayout),
                editorAddons: DocumentEditorAddons.resolve(
                    meta?.editorAddons ?? record?.editorAddons
                ),
                body: conflict.localBody,
                baseRevision: conflict.serverRevision
            )
            if var record = try await db.getRegistry(id: conflict.documentId) {
                record.revision = conflict.serverRevision
                record.dirty = true
                try await db.upsertRegistry(record)
            }
            activeConflict = nil
        } catch {
            lastError = error.localizedDescription
            activeConflict = nil
        }
    }

    /// Applies the server version locally and returns it for the open editor.
    /// Clears pending puts before fetching so drain cannot re-upload the discarded local body.
    @discardableResult
    func resolveConflictKeepServer(_ conflict: DocumentConflictState) async -> Document? {
        resolvingDocumentIds.insert(conflict.documentId)
        defer { resolvingDocumentIds.remove(conflict.documentId) }

        do {
            // Critical: drop puts while drain still skips this id (resolving / conflict).
            try await db.removePuts(for: conflict.documentId)
            await refreshPendingCount()

            let doc = try await DocumentsAPI.get(id: conflict.documentId)
            // Prefer the live GET body; fall back to the snapshot captured at 409 time.
            var resolved = doc
            if (resolved.body == nil || resolved.body?.isEmpty == true),
               !conflict.serverBody.isEmpty
            {
                resolved.body = conflict.serverBody
            }
            try await cacheFromServer(resolved)
            activeConflict = nil
            onRegistryChanged?()
            return resolved
        } catch {
            // Offline / GET failed: still accept the 409 snapshot so the UI can recover.
            do {
                try await materializeServerSnapshot(conflict)
                activeConflict = nil
                onRegistryChanged?()
                lastError = error.localizedDescription
                return try await db.getRegistry(id: conflict.documentId)?.asDocument(
                    body: conflict.serverBody
                )
            } catch {
                lastError = error.localizedDescription
                activeConflict = nil
                return nil
            }
        }
    }

    /// Writes the conflict's server snapshot when GET is unavailable.
    private func materializeServerSnapshot(_ conflict: DocumentConflictState) async throws {
        let existing = try await db.getRegistry(id: conflict.documentId)
        let meta = try await files.readMeta(id: conflict.documentId)
        let now = Date()
        let title = meta?.title ?? existing?.title ?? "Untitled"
        let author = meta?.author ?? existing?.author
        let language = meta?.language ?? existing?.language ?? "en"
        let typography = meta?.typography
            ?? existing?.typography
            ?? DocumentTypography.default.rawValue
        let pageLayout = DocumentPageLayout.resolve(
            meta?.pageLayout ?? existing?.pageLayout
        )
        let editorAddons = DocumentEditorAddons.resolve(
            meta?.editorAddons ?? existing?.editorAddons
        )
        let stub = Document(
            id: conflict.documentId,
            title: title,
            path: existing?.path ?? "documents/\(conflict.documentId)",
            revision: conflict.serverRevision,
            author: author,
            language: language,
            typography: typography,
            pageLayout: pageLayout,
            editorAddons: editorAddons,
            bodyExcerpt: Self.excerpt(conflict.serverBody),
            body: conflict.serverBody,
            createdAt: existing?.createdAt ?? now,
            updatedAt: conflict.serverUpdatedAt ?? now
        )
        try await cacheFromServer(stub)
    }

    func clearLockLost() {
        lockLostMessage = nil
    }
}
