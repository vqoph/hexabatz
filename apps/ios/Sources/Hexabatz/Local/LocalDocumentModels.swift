import Foundation

/// Local registry row (mirrors server document registry fields needed offline).
struct LocalDocumentRecord: Equatable, Sendable, Identifiable {
    var id: String
    var title: String
    var path: String
    var revision: Int
    var author: String?
    var language: String
    var documentType: String
    var typography: String
    var pageLayout: DocumentPageLayout
    var editorAddons: DocumentEditorAddons
    var bodyExcerpt: String?
    var hasListThumbnail: Bool
    var listThumbnailLightUrl: String?
    var listThumbnailDarkUrl: String?
    var listPreviewInputHash: String?
    var clientId: String?
    var serverUpdatedAt: Date?
    var localUpdatedAt: Date
    var dirty: Bool
    var createdAt: Date
    var updatedAt: Date

    func asDocument(body: String? = nil) -> Document {
        Document(
            id: id,
            title: title,
            path: path,
            revision: revision,
            author: author,
            language: language,
            documentType: documentType,
            typography: typography,
            pageLayout: pageLayout,
            editorAddons: editorAddons,
            hasListThumbnail: hasListThumbnail,
            listThumbnailLightUrl: listThumbnailLightUrl,
            listThumbnailDarkUrl: listThumbnailDarkUrl,
            bodyExcerpt: bodyExcerpt,
            body: body,
            lastOpen: nil,
            lockedBy: nil,
            lockedAt: nil,
            lockExpiresAt: nil,
            createdAt: createdAt,
            updatedAt: updatedAt
        )
    }
}

enum SyncQueueOperation: String, Sendable {
    case put
    case delete
    case pull
}

struct SyncQueueItem: Equatable, Sendable, Identifiable {
    var id: Int64
    var documentId: String
    var operation: SyncQueueOperation
    var enqueuedAt: Date
    var attempts: Int
    var lastError: String?
}

enum LocalStoreError: LocalizedError, Sendable {
    case sqlite(String)

    var errorDescription: String? {
        switch self {
        case .sqlite(let message):
            "Local database error: \(message)"
        }
    }
}
