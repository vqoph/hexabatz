import Foundation
import Observation

/// Document library: local registry first, sync pull when reachable.
@Observable
@MainActor
final class DocumentStore {
    private(set) var documents: [Document] = []
    private(set) var selectedDocument: Document?
    private(set) var isLoading = false
    private(set) var isSaving = false

    /// Last error message suitable for UI.
    var lastError: String?

    /// Whether the New Document sheet should be presented.
    var isPresentingNewDocument = false

    /// AuthStore used to apply the refreshed access token after create.
    private let authStore: AuthStore
    private let db = LocalDocumentDatabase.shared
    private let files = LocalDocumentFileStore.shared
    private let sync = DocumentSyncEngine.shared

    init(authStore: AuthStore) {
        self.authStore = authStore
        sync.onRegistryChanged = { [weak self] in
            Task { @MainActor in
                await self?.reloadFromLocalRegistry()
            }
        }
    }

    // MARK: - Load / select

    func loadDocuments() async {
        isLoading = true
        lastError = nil
        defer { isLoading = false }

        do {
            try await db.open()
            await reloadFromLocalRegistry()
            sync.start()
            sync.requestDrain()
        } catch {
            lastError = error.localizedDescription
        }
    }

    func reloadFromLocalRegistry() async {
        do {
            let records = try await db.listRegistry()
            documents = records.map { $0.asDocument() }
                .sorted { $0.updatedAt > $1.updatedAt }
        } catch {
            lastError = error.localizedDescription
        }
    }

    func selectDocument(_ document: Document) {
        selectedDocument = document
    }

    func openDocument(id: String) async {
        isLoading = true
        lastError = nil
        defer { isLoading = false }

        do {
            try await db.open()
            if let record = try await db.getRegistry(id: id) {
                let body = try? await files.readContent(id: id)
                let doc = record.asDocument(body: body)
                upsertLocal(doc)
                selectedDocument = doc
                return
            }

            let document = try await DocumentsAPI.get(id: id)
            try await sync.cacheFromServer(document)
            upsertLocal(document)
            selectedDocument = document
        } catch {
            lastError = error.localizedDescription
        }
    }

    func clearSelection() {
        selectedDocument = nil
    }

    /// Keeps list/selection revision in sync after editor saves.
    func applyDocumentUpdate(_ document: Document) {
        upsertLocal(document)
        if selectedDocument?.id == document.id {
            selectedDocument = document
        }
    }

    // MARK: - CRUD

    @discardableResult
    func createDocument(
        title: String,
        author: String? = nil,
        language: String = "en",
        documentType: String = "publication",
        body: String? = nil
    ) async throws -> Document {
        isSaving = true
        lastError = nil
        defer { isSaving = false }

        do {
            let response = try await DocumentsAPI.create(
                CreateDocumentRequest(
                    title: title,
                    author: emptyToNil(author),
                    language: language,
                    documentType: documentType,
                    body: body
                )
            )

            authStore.updateAccessToken(response.accessToken)
            try await sync.cacheFromServer(response.document)

            upsertLocal(response.document)
            selectedDocument = response.document
            isPresentingNewDocument = false
            return response.document
        } catch {
            // Offline create is out of scope for Wave 5 (server assigns id); surface error.
            lastError = error.localizedDescription
            throw error
        }
    }

    @discardableResult
    func duplicateDocument(id: String) async throws -> Document {
        isSaving = true
        lastError = nil
        defer { isSaving = false }

        do {
            let response = try await DocumentsAPI.duplicate(id: id)
            authStore.updateAccessToken(response.accessToken)
            try await sync.cacheFromServer(response.document)
            upsertLocal(response.document)
            return response.document
        } catch {
            lastError = error.localizedDescription
            throw error
        }
    }

    @discardableResult
    func patchDocument(
        id: String,
        title: String? = nil,
        author: String? = nil,
        language: String? = nil,
        documentType: String? = nil,
        typography: String? = nil,
        pageLayout: DocumentPageLayout? = nil,
        editorAddons: DocumentEditorAddons? = nil
    ) async throws -> Document {
        isSaving = true
        lastError = nil
        defer { isSaving = false }

        do {
            let updated = try await DocumentsAPI.patch(
                id: id,
                PatchDocumentRequest(
                    title: title,
                    author: author,
                    language: language,
                    documentType: documentType,
                    typography: typography,
                    pageLayout: pageLayout?.sanitizedForAPI(),
                    editorAddons: editorAddons
                )
            )
            try await sync.cacheFromServer(updated)
            upsertLocal(updated)
            if selectedDocument?.id == id {
                selectedDocument = updated
            }
            return updated
        } catch {
            lastError = error.localizedDescription
            throw error
        }
    }

    func deleteDocument(id: String) async throws {
        isSaving = true
        lastError = nil
        defer { isSaving = false }

        do {
            try await files.delete(id: id)
            try await db.deleteRegistry(id: id)
            documents.removeAll { $0.id == id }
            if selectedDocument?.id == id {
                clearSelection()
            }

            if NetworkReachability.shared.isSatisfied {
                do {
                    try await DocumentsAPI.delete(id: id)
                } catch let error as APIError {
                    if case .httpStatus(let code, _) = error, code == 404 {
                        // Already gone remotely.
                    } else {
                        try await db.enqueueDelete(documentId: id)
                        sync.requestDrain()
                        throw error
                    }
                }
            } else {
                try await db.enqueueDelete(documentId: id)
                sync.requestDrain()
            }
        } catch {
            lastError = error.localizedDescription
            throw error
        }
    }

    /// Debug / reinstall: wipe local Documents + SQLite.
    func resetLocalData() async throws {
        try await sync.resetLocalStore()
        documents = []
        selectedDocument = nil
    }

    // MARK: - Private

    private func upsertLocal(_ document: Document) {
        if let index = documents.firstIndex(where: { $0.id == document.id }) {
            documents[index] = document
        } else {
            documents.insert(document, at: 0)
        }
        documents.sort { $0.updatedAt > $1.updatedAt }
    }

    private func emptyToNil(_ value: String?) -> String? {
        guard let value else { return nil }
        let trimmed = value.trimmingCharacters(in: .whitespacesAndNewlines)
        return trimmed.isEmpty ? nil : trimmed
    }
}
