import Foundation

/// Structured 409 body from PUT (revision concurrency safety net).
struct DocumentRevisionConflict: Codable, Equatable, Sendable {
    var message: String?
    var serverRevision: Int
    var serverUpdatedAt: String
    var snapshotUrl: String?
}

/// Structured 423 body when another user holds the edit lease.
struct DocumentLockHeld: Codable, Equatable, Sendable {
    var message: String?
    var lockedBy: String
    var lockedAt: String?
    var lockExpiresAt: String
}

/// Edit lease returned by POST /documents/:id/lock and …/lock/renew.
struct DocumentLockInfo: Codable, Equatable, Sendable {
    var documentId: String
    var lockedBy: String
    var lockedAt: String
    var lockExpiresAt: String
    var heldByMe: Bool
}

/// Pending revision conflict awaiting keep-local | keep-server (no merge algorithms).
struct DocumentConflictState: Equatable, Sendable, Identifiable {
    var id: String { documentId }
    var documentId: String
    var localBody: String
    var serverBody: String
    var localRevision: Int
    var serverRevision: Int
    var serverUpdatedAt: Date?
}

/// Abandoned Wave 6 CRDT path — locks replace concurrent merge.
enum DocumentMergeStrategy: Sendable {
    case lwwWithChooser
}

enum DocumentMerge {
    static let strategy: DocumentMergeStrategy = .lwwWithChooser

    /// Only identical or one-sided append — otherwise the caller surfaces keep-local | keep-server.
    static func trivialNonOverlappingMerge(local: String, server: String) -> String? {
        if local == server { return local }
        if local.hasPrefix(server) { return local }
        if server.hasPrefix(local) { return server }
        return nil
    }
}
