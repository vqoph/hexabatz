import Foundation
import SQLite3

/// SQLite registry + FTS + ordered sync queue (single-flight put per documentId).
actor LocalDocumentDatabase {
    static let shared = LocalDocumentDatabase()

    var db: OpaquePointer?
    var isOpen = false

    func open() throws {
        guard !isOpen else { return }
        let url = LocalDocumentPaths.sqliteURL
        try FileManager.default.createDirectory(
            at: url.deletingLastPathComponent(),
            withIntermediateDirectories: true
        )
        var handle: OpaquePointer?
        let flags = SQLITE_OPEN_CREATE | SQLITE_OPEN_READWRITE | SQLITE_OPEN_FULLMUTEX
        guard sqlite3_open_v2(url.path, &handle, flags, nil) == SQLITE_OK, let handle else {
            throw LocalStoreError.sqlite("Unable to open database")
        }
        db = handle
        try exec("PRAGMA foreign_keys = ON;")
        try exec("PRAGMA journal_mode = WAL;")
        try migrate()
        isOpen = true
    }

    func close() {
        if let db {
            sqlite3_close(db)
        }
        db = nil
        isOpen = false
    }

    /// Re-open after wipe.
    func resetConnection() throws {
        close()
        try open()
    }

    // MARK: - Private

    func migrate() throws {
        try exec(
            """
            CREATE TABLE IF NOT EXISTS documents_registry (
              id TEXT PRIMARY KEY NOT NULL,
              title TEXT NOT NULL,
              path TEXT NOT NULL,
              revision INTEGER NOT NULL,
              author TEXT,
              language TEXT NOT NULL DEFAULT 'en',
              document_type TEXT NOT NULL DEFAULT 'publication',
              typography TEXT NOT NULL DEFAULT 'literata',
              page_layout TEXT NOT NULL DEFAULT '{"preset":"pocket"}',
              body_excerpt TEXT,
              client_id TEXT,
              server_updated_at TEXT,
              local_updated_at TEXT NOT NULL,
              dirty INTEGER NOT NULL DEFAULT 0,
              created_at TEXT NOT NULL,
              updated_at TEXT NOT NULL
            );
            """
        )
        // Upgrade older installs that created the registry before typography existed.
        try? exec(
            "ALTER TABLE documents_registry ADD COLUMN typography TEXT NOT NULL DEFAULT 'literata';"
        )
        try? exec(
            "ALTER TABLE documents_registry ADD COLUMN page_layout TEXT NOT NULL DEFAULT '{\"preset\":\"pocket\"}';"
        )
        try? exec(
            "ALTER TABLE documents_registry ADD COLUMN has_list_thumbnail INTEGER NOT NULL DEFAULT 0;"
        )
        try? exec(
            "ALTER TABLE documents_registry ADD COLUMN list_thumbnail_light_url TEXT;"
        )
        try? exec(
            "ALTER TABLE documents_registry ADD COLUMN list_thumbnail_dark_url TEXT;"
        )
        try? exec(
            "ALTER TABLE documents_registry ADD COLUMN list_preview_input_hash TEXT;"
        )
        try? exec(
            "ALTER TABLE documents_registry ADD COLUMN document_type TEXT NOT NULL DEFAULT 'publication';"
        )
        try? exec(
            """
            ALTER TABLE documents_registry ADD COLUMN editor_addons TEXT NOT NULL DEFAULT '{"math":false}';
            """
        )
        try exec(
            """
            CREATE TABLE IF NOT EXISTS sync_queue (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              document_id TEXT NOT NULL,
              operation TEXT NOT NULL,
              enqueued_at TEXT NOT NULL,
              attempts INTEGER NOT NULL DEFAULT 0,
              last_error TEXT
            );
            """
        )
        try exec(
            """
            CREATE INDEX IF NOT EXISTS idx_sync_queue_doc
            ON sync_queue(document_id, operation);
            """
        )
        try exec(
            """
            CREATE TABLE IF NOT EXISTS sync_state (
              key TEXT PRIMARY KEY NOT NULL,
              value TEXT NOT NULL
            );
            """
        )
        try exec(
            """
            CREATE VIRTUAL TABLE IF NOT EXISTS documents_fts USING fts5(
              document_id UNINDEXED,
              title,
              body
            );
            """
        )
    }

    func upsertFTS(id: String, title: String, body: String) throws {
        try exec("DELETE FROM documents_fts WHERE document_id = ?;", bind: { stmt in
            sqliteBindText(stmt, 1, id)
        })
        try exec(
            "INSERT INTO documents_fts (document_id, title, body) VALUES (?, ?, ?);",
            bind: { stmt in
                sqliteBindText(stmt, 1, id)
                sqliteBindText(stmt, 2, title)
                sqliteBindText(stmt, 3, body)
            }
        )
    }

    func exec(
        _ sql: String,
        bind: ((OpaquePointer) -> Void)? = nil
    ) throws {
        guard let db else { throw LocalStoreError.sqlite("Database not open") }
        var stmt: OpaquePointer?
        guard sqlite3_prepare_v2(db, sql, -1, &stmt, nil) == SQLITE_OK, let stmt else {
            throw LocalStoreError.sqlite(String(cString: sqlite3_errmsg(db)))
        }
        defer { sqlite3_finalize(stmt) }
        bind?(stmt)
        let step = sqlite3_step(stmt)
        guard step == SQLITE_DONE || step == SQLITE_ROW else {
            throw LocalStoreError.sqlite(String(cString: sqlite3_errmsg(db)))
        }
    }

    func query<T>(
        _ sql: String,
        bind: ((OpaquePointer) -> Void)? = nil,
        map: (OpaquePointer) throws -> T
    ) throws -> [T] {
        guard let db else { throw LocalStoreError.sqlite("Database not open") }
        var stmt: OpaquePointer?
        guard sqlite3_prepare_v2(db, sql, -1, &stmt, nil) == SQLITE_OK, let stmt else {
            throw LocalStoreError.sqlite(String(cString: sqlite3_errmsg(db)))
        }
        defer { sqlite3_finalize(stmt) }
        bind?(stmt)
        var results: [T] = []
        while sqlite3_step(stmt) == SQLITE_ROW {
            results.append(try map(stmt))
        }
        return results
    }

}

// MARK: - SQLite helpers (free functions avoid actor self-capture in bind closures)

let sqliteTransient = unsafeBitCast(-1, to: sqlite3_destructor_type.self)

func sqliteBindText(_ stmt: OpaquePointer, _ index: Int32, _ value: String) {
    sqlite3_bind_text(stmt, index, value, -1, sqliteTransient)
}

func sqliteBindOptionalText(_ stmt: OpaquePointer, _ index: Int32, _ value: String?) {
    if let value {
        sqliteBindText(stmt, index, value)
    } else {
        sqlite3_bind_null(stmt, index)
    }
}

func sqliteOptionalText(_ stmt: OpaquePointer, _ index: Int32) -> String? {
    guard let c = sqlite3_column_text(stmt, index) else { return nil }
    return String(cString: c)
}

func sqliteMapRecord(_ stmt: OpaquePointer) -> LocalDocumentRecord {
    LocalDocumentRecord(
        id: String(cString: sqlite3_column_text(stmt, 0)),
        title: String(cString: sqlite3_column_text(stmt, 1)),
        path: String(cString: sqlite3_column_text(stmt, 2)),
        revision: Int(sqlite3_column_int(stmt, 3)),
        author: sqliteOptionalText(stmt, 4),
        language: String(cString: sqlite3_column_text(stmt, 5)),
        documentType: sqliteOptionalText(stmt, 6) ?? "publication",
        typography: sqliteOptionalText(stmt, 7) ?? DocumentTypography.default.rawValue,
        pageLayout: DocumentPageLayout.resolve(json: sqliteOptionalText(stmt, 8)),
        editorAddons: DocumentEditorAddons.resolve(json: sqliteOptionalText(stmt, 20)),
        bodyExcerpt: sqliteOptionalText(stmt, 9),
        hasListThumbnail: sqlite3_column_int(stmt, 10) != 0,
        listThumbnailLightUrl: sqliteOptionalText(stmt, 11),
        listThumbnailDarkUrl: sqliteOptionalText(stmt, 12),
        listPreviewInputHash: sqliteOptionalText(stmt, 13),
        clientId: sqliteOptionalText(stmt, 14),
        serverUpdatedAt: sqliteOptionalText(stmt, 15).flatMap(SyncDateFormat.date(from:)),
        localUpdatedAt: SyncDateFormat.date(from: String(cString: sqlite3_column_text(stmt, 16))) ?? Date(),
        dirty: sqlite3_column_int(stmt, 17) != 0,
        createdAt: SyncDateFormat.date(from: String(cString: sqlite3_column_text(stmt, 18))) ?? Date(),
        updatedAt: SyncDateFormat.date(from: String(cString: sqlite3_column_text(stmt, 19))) ?? Date()
    )
}

