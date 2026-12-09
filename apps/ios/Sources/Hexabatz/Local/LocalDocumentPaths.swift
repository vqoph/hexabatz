import Foundation

/// On-device layout mirrors the server: `Documents/{id}/content.md` + `meta.json`.
enum LocalDocumentPaths {
    static var documentsRoot: URL {
        let root = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask).first!
        return root.appendingPathComponent("Documents", isDirectory: true)
    }

    static var sqliteURL: URL {
        let root = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first!
        let dir = root.appendingPathComponent("Hexabatz", isDirectory: true)
        return dir.appendingPathComponent("documents.sqlite")
    }

    static var thumbnailsRoot: URL {
        let root = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first!
        return root.appendingPathComponent("Hexabatz/thumbnails", isDirectory: true)
    }

    static func thumbnailCacheURL(documentId: String, variant: ListThumbnailVariant) -> URL {
        thumbnailsRoot.appendingPathComponent("\(documentId)-\(variant.rawValue).png")
    }

    static func thumbnailCacheMetaURL(documentId: String, variant: ListThumbnailVariant) -> URL {
        thumbnailsRoot.appendingPathComponent("\(documentId)-\(variant.rawValue).meta")
    }

    static func ensureThumbnailsDirectory() throws {
        try FileManager.default.createDirectory(
            at: thumbnailsRoot,
            withIntermediateDirectories: true
        )
    }

    static func documentDirectory(id: String) -> URL {
        documentsRoot.appendingPathComponent(id, isDirectory: true)
    }

    static func contentURL(id: String) -> URL {
        documentDirectory(id: id).appendingPathComponent("content.md")
    }

    static func metaURL(id: String) -> URL {
        documentDirectory(id: id).appendingPathComponent("meta.json")
    }

    static func notesURL(id: String) -> URL {
        documentDirectory(id: id).appendingPathComponent("notes.json")
    }

    static func codexURL(id: String) -> URL {
        documentDirectory(id: id).appendingPathComponent("codex.json")
    }

    /// Wipe local markdown files and SQLite (reinstall / debug reset).
    static func wipeAllLocalData() throws {
        let fm = FileManager.default
        if fm.fileExists(atPath: documentsRoot.path) {
            try fm.removeItem(at: documentsRoot)
        }
        let sqlite = sqliteURL
        let supportDir = sqlite.deletingLastPathComponent()
        if fm.fileExists(atPath: sqlite.path) {
            try fm.removeItem(at: sqlite)
        }
        for suffix in ["-wal", "-shm"] {
            let side = URL(fileURLWithPath: sqlite.path + suffix)
            if fm.fileExists(atPath: side.path) {
                try? fm.removeItem(at: side)
            }
        }
        if fm.fileExists(atPath: supportDir.path),
           (try? fm.contentsOfDirectory(atPath: supportDir.path))?.isEmpty == true {
            try? fm.removeItem(at: supportDir)
        }
        if fm.fileExists(atPath: thumbnailsRoot.path) {
            try fm.removeItem(at: thumbnailsRoot)
        }
    }
}

/// Sidecar meta matching server `meta.json` sync hints.
struct LocalDocumentMeta: Codable, Equatable, Sendable {
    var id: String
    var title: String
    var revision: Int
    var updatedAt: String
    var author: String?
    var language: String?
    /// Wire type (`plain` / `publication` / `poem`); omitted on older meta.json.
    var documentType: String?
    var typography: String?
    var pageLayout: DocumentPageLayout?
    var editorAddons: DocumentEditorAddons?
    var clientId: String?
    /// True when local notes differ from last clean server cache (Conflict V1).
    var notesDirty: Bool?
    /// True when local `codex.json` differs from last clean server cache.
    var codexDirty: Bool?
    /// Pending body PUT checkpoint mode for single-flight upload (`manual` coalesces over `auto`).
    /// Cleared after a successful body PUT; not a server field.
    var pendingCheckpointMode: CheckpointMode?
    /// Pending Codex PUT checkpoint mode (`manual` coalesces over `auto`).
    /// Cleared after a successful `putCodex`; independent of body pending mode.
    var pendingCodexCheckpointMode: CheckpointMode? = nil
}

/// Fresh ISO8601 formatters per call (`ISO8601DateFormatter` is not Sendable).
enum SyncDateFormat {
    static func string(from date: Date) -> String {
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return formatter.string(from: date)
    }

    static func date(from value: String) -> Date? {
        let fractional = ISO8601DateFormatter()
        fractional.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        if let date = fractional.date(from: value) {
            return date
        }
        let plain = ISO8601DateFormatter()
        plain.formatOptions = [.withInternetDateTime]
        return plain.date(from: value)
    }
}
