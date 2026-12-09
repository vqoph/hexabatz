import Foundation

/// NestJS document CRUD under `/api/documents`.
enum DocumentsAPI {
    /// `GET /api/documents` → `[Document]`
    /// - Parameters:
    ///   - query: optional FTS `q`
    ///   - since: optional ISO cursor for incremental registry pull
    static func list(query: String? = nil, since: String? = nil) async throws -> [Document] {
        var path = "/documents"
        var parts: [String] = []
        if let query, !query.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            let encoded = query.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? query
            parts.append("q=\(encoded)")
        }
        if let since, !since.isEmpty {
            let encoded = since.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? since
            parts.append("since=\(encoded)")
        }
        if !parts.isEmpty {
            path += "?" + parts.joined(separator: "&")
        }
        return try await APIClient.shared.request(
            method: "GET",
            path: path,
            authenticated: true
        )
    }

    /// `POST /api/documents` → `CreateDocumentResponse` (includes refreshed access token).
    static func create(_ body: CreateDocumentRequest) async throws -> CreateDocumentResponse {
        try await APIClient.shared.request(
            method: "POST",
            path: "/documents",
            body: body,
            authenticated: true
        )
    }

    /// `POST /api/documents/:id/duplicate` → `CreateDocumentResponse` (includes refreshed access token).
    static func duplicate(id: String) async throws -> CreateDocumentResponse {
        try await APIClient.shared.request(
            method: "POST",
            path: "/documents/\(id)/duplicate",
            authenticated: true
        )
    }

    /// `GET /api/documents/:id` → `Document` (meta + body).
    static func get(id: String) async throws -> Document {
        try await APIClient.shared.request(
            method: "GET",
            path: "/documents/\(id)",
            authenticated: true
        )
    }

    /// `POST /api/documents/paginate` → destination `pageCount` + breaks (no persist).
    static func paginate(_ body: PaginateDocumentRequest) async throws -> PaginateDocumentResponse {
        try await APIClient.shared.request(
            method: "POST",
            path: "/documents/paginate",
            body: body,
            authenticated: true
        )
    }

    /// `GET /api/documents/:id/raw` → markdown text for sync workers.
    static func raw(id: String) async throws -> String {
        try await APIClient.shared.requestPlainText(
            method: "GET",
            path: "/documents/\(id)/raw",
            headers: ["Accept": "text/markdown, text/plain, */*"],
            authenticated: true
        )
    }

    /// `PUT /api/documents/:id` with `If-Match: <revision>` → `Document`.
    static func put(
        id: String,
        revision: Int,
        _ body: PutDocumentRequest
    ) async throws -> Document {
        try await APIClient.shared.request(
            method: "PUT",
            path: "/documents/\(id)",
            body: body,
            headers: ["If-Match": String(revision)],
            authenticated: true
        )
    }

    /// `GET /api/documents/:id/revisions` → `DocumentRevisionsResponse` (newest first).
    static func listRevisions(id: String) async throws -> DocumentRevisionsResponse {
        try await APIClient.shared.request(
            method: "GET",
            path: "/documents/\(id)/revisions",
            authenticated: true
        )
    }

    /// `GET /api/documents/:id/revisions/:revision` → `DocumentRevisionSnapshotResponse`.
    static func getRevision(
        id: String,
        revision: Int
    ) async throws -> DocumentRevisionSnapshotResponse {
        try await APIClient.shared.request(
            method: "GET",
            path: "/documents/\(id)/revisions/\(revision)",
            authenticated: true
        )
    }

    /// `POST /api/documents/:id/revisions/:revision/restore` with `If-Match` → `Document`.
    /// - Parameters:
    ///   - revision: Checkpoint document revision to restore.
    ///   - ifMatch: Expected live document revision (concurrency token).
    static func restoreRevision(
        id: String,
        revision: Int,
        ifMatch: Int
    ) async throws -> Document {
        try await APIClient.shared.request(
            method: "POST",
            path: "/documents/\(id)/revisions/\(revision)/restore",
            headers: ["If-Match": String(ifMatch)],
            authenticated: true
        )
    }

    /// `PATCH /api/documents/:id` → `Document` (title/meta only).
    static func patch(id: String, _ body: PatchDocumentRequest) async throws -> Document {
        try await APIClient.shared.request(
            method: "PATCH",
            path: "/documents/\(id)",
            body: body,
            authenticated: true
        )
    }

    /// `DELETE /api/documents/:id` → 204
    static func delete(id: String) async throws {
        try await APIClient.shared.requestVoid(
            method: "DELETE",
            path: "/documents/\(id)",
            authenticated: true
        )
    }

    /// `GET /api/documents/:id/outline` → `DocumentOutline`
    static func outline(id: String) async throws -> DocumentOutline {
        try await APIClient.shared.request(
            method: "GET",
            path: "/documents/\(id)/outline",
            authenticated: true
        )
    }

    /// `POST /api/documents/:id/lock` → `DocumentLockInfo`
    static func acquireLock(id: String) async throws -> DocumentLockInfo {
        try await APIClient.shared.request(
            method: "POST",
            path: "/documents/\(id)/lock",
            authenticated: true
        )
    }

    /// `POST /api/documents/:id/lock/take-over` → `DocumentLockInfo`
    static func takeOverLock(id: String) async throws -> DocumentLockInfo {
        try await APIClient.shared.request(
            method: "POST",
            path: "/documents/\(id)/lock/take-over",
            authenticated: true
        )
    }

    /// `POST /api/documents/:id/lock/renew` → `DocumentLockInfo`
    static func renewLock(id: String) async throws -> DocumentLockInfo {
        try await APIClient.shared.request(
            method: "POST",
            path: "/documents/\(id)/lock/renew",
            authenticated: true
        )
    }

    /// `DELETE /api/documents/:id/lock` → 204
    static func releaseLock(id: String) async throws {
        try await APIClient.shared.requestVoid(
            method: "DELETE",
            path: "/documents/\(id)/lock",
            authenticated: true
        )
    }

    // MARK: - Codex

    /// `GET /api/documents/:id/codex` → `CodexFile`
    static func getCodex(id: String) async throws -> CodexFile {
        try await APIClient.shared.request(
            method: "GET",
            path: "/documents/\(id)/codex",
            authenticated: true
        )
    }

    /// `PUT /api/documents/:id/codex` with `If-Match: <revision>` → Codex + new revision.
    /// Requires edit lock. Success headers carry `ETag` / `X-Document-Revision`.
    static func putCodex(
        id: String,
        revision: Int,
        codex: CodexFile,
        checkpointMode: CheckpointMode = .auto
    ) async throws -> PutCodexResult {
        let body = PutDocumentCodexRequest(codex: codex, checkpointMode: checkpointMode)
        let (saved, response): (CodexFile, HTTPURLResponse) = try await APIClient.shared.requestWithResponse(
            method: "PUT",
            path: "/documents/\(id)/codex",
            body: body,
            headers: ["If-Match": String(revision)],
            authenticated: true
        )
        guard let newRevision = DocumentRevisionHeaders.parseRevision(from: response) else {
            throw APIError.decoding("Missing document revision headers on PUT /codex")
        }
        return PutCodexResult(codex: saved, revision: newRevision)
    }

    /// `POST /api/documents/:id/codex/suggest-tags` → `SuggestCodexTagsResponse`
    static func suggestCodexTags(
        id: String,
        _ body: SuggestCodexTagsRequest
    ) async throws -> SuggestCodexTagsResponse {
        try await APIClient.shared.request(
            method: "POST",
            path: "/documents/\(id)/codex/suggest-tags",
            body: body,
            authenticated: true
        )
    }
}
