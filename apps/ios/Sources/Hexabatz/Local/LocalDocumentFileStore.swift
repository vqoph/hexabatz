import Foundation

/// On-disk notes.json wrapper (matches server / shared `DocumentNotesFile`).
private struct DocumentNotesFile: Codable, Equatable, Sendable {
    var notes: [DocumentNote]
}

/// File-first store: reads/writes `content.md` + `meta.json` + `notes.json` + `codex.json`
/// under the app Documents container.
actor LocalDocumentFileStore {
    static let shared = LocalDocumentFileStore()

    private let encoder: JSONEncoder
    private let decoder: JSONDecoder
    private let fileManager = FileManager.default

    init() {
        encoder = JSONCoding.makeEncoder()
        encoder.outputFormatting = [.prettyPrinted, .sortedKeys]
        decoder = JSONCoding.makeDecoder()
    }

    func ensureRoot() throws {
        try fileManager.createDirectory(
            at: LocalDocumentPaths.documentsRoot,
            withIntermediateDirectories: true
        )
    }

    func exists(id: String) -> Bool {
        fileManager.fileExists(atPath: LocalDocumentPaths.contentURL(id: id).path)
    }

    func readContent(id: String) throws -> String {
        let url = LocalDocumentPaths.contentURL(id: id)
        guard fileManager.fileExists(atPath: url.path) else { return "" }
        return try String(contentsOf: url, encoding: .utf8)
    }

    func readMeta(id: String) throws -> LocalDocumentMeta? {
        let url = LocalDocumentPaths.metaURL(id: id)
        guard fileManager.fileExists(atPath: url.path) else { return nil }
        let data = try Data(contentsOf: url)
        return try decoder.decode(LocalDocumentMeta.self, from: data)
    }

    /// Reads sidecar notes; missing `notes.json` yields an empty array.
    func readNotes(id: String) throws -> [DocumentNote] {
        let url = LocalDocumentPaths.notesURL(id: id)
        guard fileManager.fileExists(atPath: url.path) else { return [] }
        let data = try Data(contentsOf: url)
        let file = try decoder.decode(DocumentNotesFile.self, from: data)
        return file.notes
    }

    func writeNotes(id: String, notes: [DocumentNote]) throws {
        try ensureRoot()
        let dir = LocalDocumentPaths.documentDirectory(id: id)
        try fileManager.createDirectory(at: dir, withIntermediateDirectories: true)
        let data = try encoder.encode(DocumentNotesFile(notes: notes))
        try data.write(to: LocalDocumentPaths.notesURL(id: id), options: .atomic)
    }

    /// Reads sidecar Codex; missing `codex.json` yields an empty file.
    func readCodex(id: String) throws -> CodexFile {
        let url = LocalDocumentPaths.codexURL(id: id)
        guard fileManager.fileExists(atPath: url.path) else { return .empty }
        let data = try Data(contentsOf: url)
        return try decoder.decode(CodexFile.self, from: data)
    }

    func writeCodex(id: String, codex: CodexFile) throws {
        try ensureRoot()
        let dir = LocalDocumentPaths.documentDirectory(id: id)
        try fileManager.createDirectory(at: dir, withIntermediateDirectories: true)
        let data = try encoder.encode(CodexTags.normalizeFile(codex))
        try data.write(to: LocalDocumentPaths.codexURL(id: id), options: .atomic)
    }

    func write(id: String, content: String, meta: LocalDocumentMeta) throws {
        try ensureRoot()
        let dir = LocalDocumentPaths.documentDirectory(id: id)
        try fileManager.createDirectory(at: dir, withIntermediateDirectories: true)
        try content.write(to: LocalDocumentPaths.contentURL(id: id), atomically: true, encoding: .utf8)
        let metaData = try encoder.encode(meta)
        try metaData.write(to: LocalDocumentPaths.metaURL(id: id), options: .atomic)
    }

    func delete(id: String) throws {
        let dir = LocalDocumentPaths.documentDirectory(id: id)
        if fileManager.fileExists(atPath: dir.path) {
            try fileManager.removeItem(at: dir)
        }
    }

    /// Materialize a server document into the local file layout (body + notes + meta).
    /// When `document.notes` is nil (e.g. offline conflict stub), existing `notes.json` is left untouched.
    /// Does not touch `codex.json` — Codex is loaded via its dedicated REST endpoint.
    func materialize(_ document: Document, clientId: String?) throws {
        let body = document.body ?? ""
        let existingMeta = try? readMeta(id: document.id)
        let meta = LocalDocumentMeta(
            id: document.id,
            title: document.title,
            revision: document.revision,
            updatedAt: SyncDateFormat.string(from: document.updatedAt),
            author: document.author,
            language: document.language,
            documentType: document.documentType,
            typography: document.typography,
            pageLayout: document.pageLayout,
            editorAddons: document.editorAddons,
            clientId: clientId,
            notesDirty: false,
            // Preserve dirty Codex across body materialize; clear only when explicitly flushed.
            codexDirty: existingMeta?.codexDirty ?? false,
            pendingCheckpointMode: nil,
            // Preserve Codex checkpoint intent across body-only materialize.
            pendingCodexCheckpointMode: existingMeta?.pendingCodexCheckpointMode
        )
        try write(id: document.id, content: body, meta: meta)
        if let notes = document.notes {
            try writeNotes(id: document.id, notes: notes)
        }
    }
}
