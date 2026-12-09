import Foundation
import Observation

/// State for the Google Docs on-demand sync wizard (single screen).
@Observable
@MainActor
final class GoogleDocsStore {
    private(set) var status: GoogleLinkStatus?
    private(set) var docs: [GoogleDocListItem] = []
    private(set) var isLoadingStatus = false
    private(set) var isLoadingDocs = false
    private(set) var isLinking = false
    private(set) var isUnlinking = false
    private(set) var isSyncing = false

    /// Selected Google file ids.
    var selectedIds: Set<String> = []
    /// Per-file sync direction; defaults to last stored strategy when linked.
    var directions: [String: GoogleSyncDirection] = [:]
    /// Search filter for the select list.
    var searchQuery = ""

    var lastError: String?
    var syncResults: [GoogleSyncItemResult] = []
    var didSyncSuccessfully = false

    private var didInitializeSelection = false

    var isLinked: Bool { status?.linked == true }

    var selectedDocs: [GoogleDocListItem] {
        docs.filter { selectedIds.contains($0.id) }
    }

    var filteredDocs: [GoogleDocListItem] {
        let query = searchQuery.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !query.isEmpty else { return docs }
        return docs.filter { $0.name.localizedCaseInsensitiveContains(query) }
    }

    // MARK: - Status / link

    func refreshStatus() async {
        isLoadingStatus = true
        lastError = nil
        defer { isLoadingStatus = false }
        do {
            status = try await GoogleIntegrationsAPI.status()
        } catch {
            lastError = error.localizedDescription
        }
    }

    func linkGoogle() async {
        isLinking = true
        lastError = nil
        defer { isLinking = false }

        guard let token = KeychainStore.accessToken, !token.isEmpty else {
            lastError = GoogleLinkAuthError.missingAccessToken.localizedDescription
            return
        }

        do {
            let linked = try await GoogleLinkAuthSession.link(accessToken: token)
            if linked {
                await refreshStatus()
                if isLinked {
                    await loadDocs()
                }
            } else {
                lastError = "Google account was not linked."
            }
        } catch is CancellationError {
            // User dismissed the browser — no error banner.
        } catch {
            lastError = error.localizedDescription
        }
    }

    func unlinkGoogle() async {
        isUnlinking = true
        lastError = nil
        defer { isUnlinking = false }
        do {
            try await GoogleIntegrationsAPI.unlink()
            status = GoogleLinkStatus(linked: false, email: nil)
            docs = []
            selectedIds = []
            directions = [:]
            searchQuery = ""
            didInitializeSelection = false
        } catch {
            lastError = error.localizedDescription
        }
    }

    // MARK: - Docs / selection

    func loadDocs() async {
        isLoadingDocs = true
        lastError = nil
        defer { isLoadingDocs = false }
        do {
            docs = try await GoogleIntegrationsAPI.listDocs()
            if !didInitializeSelection {
                let linkedDocs = docs.filter(\.isLinked)
                selectedIds = Set(linkedDocs.map(\.id))
                for doc in linkedDocs {
                    directions[doc.id] = doc.preferredDirection
                }
                didInitializeSelection = true
            } else {
                selectedIds = selectedIds.intersection(Set(docs.map(\.id)))
            }
            for doc in docs where directions[doc.id] == nil {
                directions[doc.id] = doc.preferredDirection
            }
        } catch {
            lastError = error.localizedDescription
        }
    }

    func toggleSelection(_ id: String) {
        if selectedIds.contains(id) {
            selectedIds.remove(id)
        } else {
            selectedIds.insert(id)
            if directions[id] == nil {
                let preferred = docs.first(where: { $0.id == id })?.preferredDirection ?? .newest
                directions[id] = preferred
            }
        }
    }

    func setDirection(_ direction: GoogleSyncDirection, for id: String) {
        directions[id] = direction
    }

    func direction(for id: String) -> GoogleSyncDirection {
        let preferred = docs.first(where: { $0.id == id })?.preferredDirection ?? .newest
        let requested = directions[id] ?? preferred
        guard let doc = docs.first(where: { $0.id == id }) else { return requested }
        let allowed = availableDirections(for: doc)
        return allowed.contains(requested) ? requested : .newest
    }

    /// Available directions for a doc. Unlinked docs cannot use app→Google without a documentId.
    func availableDirections(for doc: GoogleDocListItem) -> [GoogleSyncDirection] {
        if doc.isLinked {
            return [.newest, .googleToApp, .appToGoogle]
        }
        return [.newest, .googleToApp]
    }

    // MARK: - Sync

    func syncSelected() async {
        guard !selectedDocs.isEmpty else { return }
        isSyncing = true
        lastError = nil
        didSyncSuccessfully = false
        syncResults = []
        defer { isSyncing = false }

        let items = selectedDocs.map { doc in
            GoogleSyncItemRequest(
                googleFileId: doc.id,
                direction: direction(for: doc.id),
                documentId: doc.linkedDocumentId
            )
        }

        do {
            syncResults = try await GoogleIntegrationsAPI.sync(
                GoogleSyncRequest(items: items)
            )
            await DocumentSyncEngine.shared.pullIncremental()
            didSyncSuccessfully = true
        } catch {
            lastError = error.localizedDescription
        }
    }

    /// Sync a single already-linked Hexabatz document (document menu).
    static func syncLinkedDocument(
        documentId: String,
        googleFileId: String,
        direction: GoogleSyncDirection = .newest
    ) async throws -> [GoogleSyncItemResult] {
        let results = try await GoogleIntegrationsAPI.sync(
            GoogleSyncRequest(items: [
                GoogleSyncItemRequest(
                    googleFileId: googleFileId,
                    direction: direction,
                    documentId: documentId
                ),
            ])
        )
        await DocumentSyncEngine.shared.pullIncremental()
        return results
    }

    struct LinkedGoogleDoc: Sendable {
        var googleFileId: String
        var direction: GoogleSyncDirection
    }

    /// Loads Drive docs and returns `documentId → link info` for linked pairs.
    static func linkedDocsByDocumentId() async throws -> [String: LinkedGoogleDoc] {
        let status = try await GoogleIntegrationsAPI.status()
        guard status.linked else { return [:] }
        let docs = try await GoogleIntegrationsAPI.listDocs()
        var map: [String: LinkedGoogleDoc] = [:]
        for doc in docs {
            if let documentId = doc.linkedDocumentId {
                map[documentId] = LinkedGoogleDoc(
                    googleFileId: doc.id,
                    direction: doc.preferredDirection
                )
            }
        }
        return map
    }
}
