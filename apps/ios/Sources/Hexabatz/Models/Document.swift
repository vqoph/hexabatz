import Foundation

/// Sidecar note record — matches NestJS `DocumentNoteDto` / shared `DocumentNoteRecord`.
/// Single source of truth for notes APIs (resolve/renumber) and Document/Put payloads.
struct DocumentNote: Codable, Equatable, Identifiable, Sendable {
    var id: String
    var body: String
    var createdAt: Date
    var updatedAt: Date
}

/// Matches NestJS `DocumentResponseDto`.
struct Document: Codable, Identifiable, Equatable, Sendable {
    let id: String
    var title: String
    var path: String
    var revision: Int
    var author: String?
    var language: String
    var documentType: String
    /// OFL family id (e.g. `literata`); defaults when older payloads omit the field.
    var typography: String
    /// Destination page format for reader preview; defaults to pocket when omitted.
    var pageLayout: DocumentPageLayout
    /// Editor toolbar addons (math insert controls); defaults when omitted.
    var editorAddons: DocumentEditorAddons
    /// Destination page count from shared pagination (recomputed on save).
    var pageCount: Int
    /// Destination page breaks for folio overlays (UTF-16 pos + trailingSpacePx).
    var pageBreaks: [PaginationBreak]?
    /// Pre-rendered list thumbnail PNGs are available on the server (auth required).
    var hasListThumbnail: Bool
    /// Relative API path, e.g. `/api/documents/{id}/thumbnail/light`.
    var listThumbnailLightUrl: String?
    /// Relative API path, e.g. `/api/documents/{id}/thumbnail/dark`.
    var listThumbnailDarkUrl: String?
    var bodyExcerpt: String?
    /// Full markdown body (present on get / create / put).
    var body: String?
    /// Sidecar notes (present on get / create / put).
    var notes: [DocumentNote]?
    /// Narrative Codex sidecar. Present on get / put / restore-with-codex;
    /// absent on legacy restore envelopes (leave local `codex.json` alone).
    var codex: CodexFile?
    var lastOpen: Date?
    var lockedBy: String?
    var lockedAt: Date?
    var lockExpiresAt: Date?
    var createdAt: Date
    var updatedAt: Date

    enum CodingKeys: String, CodingKey {
        case id, title, path, revision, author, language, documentType, typography, pageLayout, editorAddons
        case pageCount, pageBreaks
        case hasListThumbnail, listThumbnailLightUrl, listThumbnailDarkUrl
        case bodyExcerpt, body, notes, codex, lastOpen, lockedBy, lockedAt, lockExpiresAt
        case createdAt, updatedAt
    }

    init(
        id: String,
        title: String,
        path: String,
        revision: Int,
        author: String? = nil,
        language: String = "en",
        documentType: String = "publication",
        typography: String = DocumentTypography.default.rawValue,
        pageLayout: DocumentPageLayout = .default,
        editorAddons: DocumentEditorAddons = .default,
        pageCount: Int = 1,
        pageBreaks: [PaginationBreak]? = nil,
        hasListThumbnail: Bool = false,
        listThumbnailLightUrl: String? = nil,
        listThumbnailDarkUrl: String? = nil,
        bodyExcerpt: String? = nil,
        body: String? = nil,
        notes: [DocumentNote]? = nil,
        codex: CodexFile? = nil,
        lastOpen: Date? = nil,
        lockedBy: String? = nil,
        lockedAt: Date? = nil,
        lockExpiresAt: Date? = nil,
        createdAt: Date,
        updatedAt: Date
    ) {
        self.id = id
        self.title = title
        self.path = path
        self.revision = revision
        self.author = author
        self.language = language
        self.documentType = documentType
        self.typography = typography
        self.pageLayout = pageLayout
        self.editorAddons = editorAddons
        self.pageCount = max(1, pageCount)
        self.pageBreaks = pageBreaks
        self.hasListThumbnail = hasListThumbnail
        self.listThumbnailLightUrl = listThumbnailLightUrl
        self.listThumbnailDarkUrl = listThumbnailDarkUrl
        self.bodyExcerpt = bodyExcerpt
        self.body = body
        self.notes = notes
        self.codex = codex
        self.lastOpen = lastOpen
        self.lockedBy = lockedBy
        self.lockedAt = lockedAt
        self.lockExpiresAt = lockExpiresAt
        self.createdAt = createdAt
        self.updatedAt = updatedAt
    }

    init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = try container.decode(String.self, forKey: .id)
        title = try container.decode(String.self, forKey: .title)
        path = try container.decode(String.self, forKey: .path)
        revision = try container.decode(Int.self, forKey: .revision)
        author = try container.decodeIfPresent(String.self, forKey: .author)
        language = try container.decodeIfPresent(String.self, forKey: .language) ?? "en"
        documentType = try container.decodeIfPresent(String.self, forKey: .documentType) ?? "publication"
        typography = try container.decodeIfPresent(String.self, forKey: .typography)
            ?? DocumentTypography.default.rawValue
        pageLayout = DocumentPageLayout.resolve(
            try container.decodeIfPresent(DocumentPageLayout.self, forKey: .pageLayout)
        )
        editorAddons = DocumentEditorAddons.resolve(
            try container.decodeIfPresent(DocumentEditorAddons.self, forKey: .editorAddons)
        )
        pageCount = max(1, try container.decodeIfPresent(Int.self, forKey: .pageCount) ?? 1)
        pageBreaks = try container.decodeIfPresent([PaginationBreak].self, forKey: .pageBreaks)
        hasListThumbnail = try container.decodeIfPresent(Bool.self, forKey: .hasListThumbnail) ?? false
        listThumbnailLightUrl = try container.decodeIfPresent(String.self, forKey: .listThumbnailLightUrl)
        listThumbnailDarkUrl = try container.decodeIfPresent(String.self, forKey: .listThumbnailDarkUrl)
        bodyExcerpt = try container.decodeIfPresent(String.self, forKey: .bodyExcerpt)
        body = try container.decodeIfPresent(String.self, forKey: .body)
        notes = try container.decodeIfPresent([DocumentNote].self, forKey: .notes)
        codex = try container.decodeIfPresent(CodexFile.self, forKey: .codex)
        lastOpen = try container.decodeIfPresent(Date.self, forKey: .lastOpen)
        lockedBy = try container.decodeIfPresent(String.self, forKey: .lockedBy)
        lockedAt = try container.decodeIfPresent(Date.self, forKey: .lockedAt)
        lockExpiresAt = try container.decodeIfPresent(Date.self, forKey: .lockExpiresAt)
        createdAt = try container.decode(Date.self, forKey: .createdAt)
        updatedAt = try container.decode(Date.self, forKey: .updatedAt)
    }

    func encode(to encoder: Encoder) throws {
        var container = encoder.container(keyedBy: CodingKeys.self)
        try container.encode(id, forKey: .id)
        try container.encode(title, forKey: .title)
        try container.encode(path, forKey: .path)
        try container.encode(revision, forKey: .revision)
        try container.encodeIfPresent(author, forKey: .author)
        try container.encode(language, forKey: .language)
        try container.encode(documentType, forKey: .documentType)
        try container.encode(typography, forKey: .typography)
        try container.encode(pageLayout, forKey: .pageLayout)
        try container.encode(editorAddons, forKey: .editorAddons)
        try container.encode(pageCount, forKey: .pageCount)
        try container.encodeIfPresent(pageBreaks, forKey: .pageBreaks)
        try container.encode(hasListThumbnail, forKey: .hasListThumbnail)
        try container.encodeIfPresent(listThumbnailLightUrl, forKey: .listThumbnailLightUrl)
        try container.encodeIfPresent(listThumbnailDarkUrl, forKey: .listThumbnailDarkUrl)
        try container.encodeIfPresent(bodyExcerpt, forKey: .bodyExcerpt)
        try container.encodeIfPresent(body, forKey: .body)
        try container.encodeIfPresent(notes, forKey: .notes)
        try container.encodeIfPresent(codex, forKey: .codex)
        try container.encodeIfPresent(lastOpen, forKey: .lastOpen)
        try container.encodeIfPresent(lockedBy, forKey: .lockedBy)
        try container.encodeIfPresent(lockedAt, forKey: .lockedAt)
        try container.encodeIfPresent(lockExpiresAt, forKey: .lockExpiresAt)
        try container.encode(createdAt, forKey: .createdAt)
        try container.encode(updatedAt, forKey: .updatedAt)
    }

    /// True when an unexpired lease is held by someone other than `userId`.
    func isLockedByOther(userId: String?, now: Date = Date()) -> Bool {
        guard let lockedBy, let lockExpiresAt, lockExpiresAt > now else { return false }
        guard let userId else { return true }
        return lockedBy != userId
    }
}

/// Matches NestJS `CreateDocumentResponseDto` (create returns a refreshed access token).
struct CreateDocumentResponse: Codable, Equatable, Sendable {
    var document: Document
    var accessToken: String
}

/// Matches NestJS `CreateDocumentDto`.
struct CreateDocumentRequest: Codable, Equatable, Sendable {
    var title: String
    var author: String?
    var language: String?
    var documentType: String?
    var typography: String?
    var pageLayout: DocumentPageLayout?
    var editorAddons: DocumentEditorAddons?
    var body: String?
}

/// Matches NestJS `CheckpointMode` on `PutDocumentDto`.
enum CheckpointMode: String, Codable, Equatable, Sendable {
    case auto
    case manual
    case skip

    /// Single-flight put coalesce: `manual` wins over any prior pending mode.
    static func coalescePending(existing: CheckpointMode?, incoming: CheckpointMode) -> CheckpointMode {
        if existing == .manual || incoming == .manual {
            return .manual
        }
        return incoming
    }
}

/// Matches NestJS checkpoint `kind` / `labelKey` on history DTOs.
enum DocumentRevisionKind: String, Codable, Equatable, Sendable {
    case auto
    case manual
    case restore
}

/// Matches NestJS `DocumentRevisionCheckpointDto`.
struct DocumentRevisionCheckpoint: Codable, Equatable, Identifiable, Sendable {
    let id: String
    /// Document revision captured by this checkpoint.
    var revision: Int
    var createdAt: Date
    var createdByUserId: String?
    var kind: DocumentRevisionKind
    /// i18n key for UI label (same values as `kind` in v1).
    var labelKey: DocumentRevisionKind
    /// SHA-256 of the content-addressed envelope.
    var contentHash: String
    var parentCheckpointId: String?
    var byteLength: Int
}

/// Matches NestJS `DocumentRevisionsResponseDto`.
struct DocumentRevisionsResponse: Codable, Equatable, Sendable {
    var checkpoints: [DocumentRevisionCheckpoint]
}

/// Matches NestJS snapshot `payloadEncoding`.
enum DocumentRevisionPayloadEncoding: String, Codable, Equatable, Sendable {
    case utf8Plain = "utf8-plain"
}

/// Matches NestJS `DocumentRevisionSnapshotResponseDto`.
struct DocumentRevisionSnapshotResponse: Codable, Equatable, Sendable {
    var checkpoint: DocumentRevisionCheckpoint
    /// Markdown body (plaintext encoding only).
    var body: String
    /// Notes sidecar payload.
    var notes: [DocumentNote]
    /// Codex sidecar when the envelope included it; absent on legacy checkpoints.
    var codex: CodexFile? = nil
    /// Envelope encoding; v1 stores plaintext bodies the API can read.
    var payloadEncoding: DocumentRevisionPayloadEncoding
}

/// Matches NestJS `PutDocumentDto` (full body replace with If-Match revision).
struct PutDocumentRequest: Codable, Equatable, Sendable {
    var title: String?
    var author: String?
    var language: String?
    var typography: String?
    var pageLayout: DocumentPageLayout?
    var editorAddons: DocumentEditorAddons?
    var body: String
    /// Sidecar notes for this document (stored in notes.json).
    var notes: [DocumentNote]?
    /// Opaque client id for sync hints (persisted in server meta.json).
    var clientId: String?
    /// History checkpoint policy for this write (`auto` / `manual` / `skip`).
    var checkpointMode: CheckpointMode? = nil
}

/// Matches NestJS `PatchDocumentDto` (meta only).
struct PatchDocumentRequest: Codable, Equatable, Sendable {
    var title: String?
    var author: String?
    var language: String?
    var documentType: String?
    var typography: String?
    var pageLayout: DocumentPageLayout?
    var editorAddons: DocumentEditorAddons?
}

/// Matches NestJS `PaginateDocumentDto` — live destination pagination (no persist).
struct PaginateDocumentRequest: Codable, Equatable, Sendable {
    var body: String
    var pageLayout: DocumentPageLayout?
    var typography: String?
}

/// Matches NestJS `PaginateDocumentResponseDto`.
struct PaginateDocumentResponse: Codable, Equatable, Sendable {
    var pageCount: Int
    var breaks: [PaginationBreak]
}
