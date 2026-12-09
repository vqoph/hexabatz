import Foundation

/// Minimal SSE payload for document events (hints only — no markdown body).
struct DocumentEvent: Codable, Equatable, Sendable {
    enum Kind: String, Codable, Sendable {
        case updated
        case created
        case deleted
        case lockChanged = "lock.changed"
    }

    var event: Kind
    var id: String
    var title: String?
    var revision: Int?
    var actorUserId: String?
    /// Opaque client instance that produced the event (`X-Client-Id`).
    var actorClientId: String?
    var lockedBy: String?
    var lockedAt: String?
    var lockExpiresAt: String?
}

/// Pure decisions for document events → EditorStore (unit-tested; no I/O).
/// Lock lease is per user id, so same-user peers (web tab / other device)
/// must become read-only and still rehydrate.
enum DocumentEventReducer {
    enum Effect: Equatable, Sendable, CustomStringConvertible {
        case ignore
        case markLockedByOther(DocumentLockHeld)
        case markUnlockedAndRetryAcquire
        case rehydrateFromServer

        var description: String {
            switch self {
            case .ignore: "ignore"
            case .markLockedByOther: "markLockedByOther"
            case .markUnlockedAndRetryAcquire: "markUnlockedAndRetryAcquire"
            case .rehydrateFromServer: "rehydrateFromServer"
            }
        }
    }

    static func effect(
        for event: DocumentEvent,
        documentId: String,
        currentUserId _: String?,
        localClientId: String,
        localRevision: Int,
        isReadOnly: Bool,
        holdsLock: Bool = false,
        hasUnsavedChanges: Bool = false
    ) -> Effect {
        guard event.id == documentId else { return .ignore }

        // Ignore only this install's echoes — same-user peers (web tab, other device) apply.
        if let actorClient = event.actorClientId,
           !localClientId.isEmpty,
           actorClient == localClientId
        {
            return .ignore
        }

        switch event.event {
        case .lockChanged:
            return lockEffect(for: event)
        case .updated, .created:
            guard let remoteRevision = event.revision, remoteRevision > localRevision else {
                return .ignore
            }
            // Read-only / non-holders always refetch; dirty lock holders keep local (If-Match).
            if isReadOnly || !holdsLock || !hasUnsavedChanges {
                return .rehydrateFromServer
            }
            return .ignore
        case .deleted:
            return .ignore
        }
    }

    private static func lockEffect(for event: DocumentEvent) -> Effect {
        // After self-echo filter, any non-null lockedBy is another client — including the
        // same user on web / another device (API lease is per user, not per client).
        guard let lockedBy = event.lockedBy, !lockedBy.isEmpty else {
            return .markUnlockedAndRetryAcquire
        }
        guard let lockExpiresAt = event.lockExpiresAt, !lockExpiresAt.isEmpty else {
            return .ignore
        }
        return .markLockedByOther(
            DocumentLockHeld(
                message: "Document is locked by another user",
                lockedBy: lockedBy,
                lockedAt: event.lockedAt,
                lockExpiresAt: lockExpiresAt
            )
        )
    }
}

/// Accumulates SSE frames and yields `data:` payloads (one JSON object per event).
enum DocumentEventsSSEParser {
    /// Appends a line (without trailing newline). On a blank line, returns completed data payloads.
    static func push(line: String, buffer: inout String) -> [String] {
        if line.isEmpty {
            let payloads = extractDataPayloads(from: buffer)
            buffer = ""
            return payloads
        }
        if line.hasPrefix(":") {
            // Comment line
            return []
        }
        if !buffer.isEmpty {
            buffer.append("\n")
        }
        buffer.append(line)
        return []
    }

    static func extractDataPayloads(from frame: String) -> [String] {
        var chunks: [String] = []
        for rawLine in frame.split(separator: "\n", omittingEmptySubsequences: false) {
            let line = String(rawLine)
            if line == "event: ping" || line == "event:ping" { return [] }
            guard line.hasPrefix("data:") else { continue }
            var value = String(line.dropFirst(5))
            if value.hasPrefix(" ") {
                value = String(value.dropFirst())
            }
            chunks.append(value)
        }
        guard !chunks.isEmpty else { return [] }
        return [chunks.joined(separator: "\n")]
    }
}
