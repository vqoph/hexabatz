import Foundation
import SQLite3

extension LocalDocumentDatabase {
    // MARK: - Sync queue (ordered, single-flight put per document)

    /// Enqueue a put; replaces any existing pending put for the same document (single-flight).
    func enqueuePut(documentId: String) throws {
        try open()
        try exec(
            """
            DELETE FROM sync_queue
            WHERE document_id = ? AND operation = 'put';
            """,
            bind: { stmt in sqliteBindText(stmt, 1, documentId) }
        )
        let now = SyncDateFormat.string(from: Date())
        try exec(
            """
            INSERT INTO sync_queue (document_id, operation, enqueued_at, attempts, last_error)
            VALUES (?, 'put', ?, 0, NULL);
            """,
            bind: { stmt in
                sqliteBindText(stmt, 1, documentId)
                sqliteBindText(stmt, 2, now)
            }
        )
    }

    func enqueueDelete(documentId: String) throws {
        try open()
        try exec(
            "DELETE FROM sync_queue WHERE document_id = ? AND operation = 'put';",
            bind: { stmt in sqliteBindText(stmt, 1, documentId) }
        )
        let now = SyncDateFormat.string(from: Date())
        try exec(
            """
            INSERT INTO sync_queue (document_id, operation, enqueued_at, attempts, last_error)
            VALUES (?, 'delete', ?, 0, NULL);
            """,
            bind: { stmt in
                sqliteBindText(stmt, 1, documentId)
                sqliteBindText(stmt, 2, now)
            }
        )
    }

    func enqueuePull(documentId: String) throws {
        try open()
        let now = SyncDateFormat.string(from: Date())
        try exec(
            """
            INSERT INTO sync_queue (document_id, operation, enqueued_at, attempts, last_error)
            VALUES (?, 'pull', ?, 0, NULL);
            """,
            bind: { stmt in
                sqliteBindText(stmt, 1, documentId)
                sqliteBindText(stmt, 2, now)
            }
        )
    }

    /// Next queue items in FIFO order.
    func nextQueueItems(limit: Int = 20) throws -> [SyncQueueItem] {
        try open()
        return try query(
            """
            SELECT id, document_id, operation, enqueued_at, attempts, last_error
            FROM sync_queue
            ORDER BY id ASC
            LIMIT ?;
            """,
            bind: { stmt in sqlite3_bind_int(stmt, 1, Int32(limit)) }
        ) { stmt in
            let opRaw = String(cString: sqlite3_column_text(stmt, 2))
            return SyncQueueItem(
                id: sqlite3_column_int64(stmt, 0),
                documentId: String(cString: sqlite3_column_text(stmt, 1)),
                operation: SyncQueueOperation(rawValue: opRaw) ?? .put,
                enqueuedAt: SyncDateFormat.date(from: String(cString: sqlite3_column_text(stmt, 3))) ?? Date(),
                attempts: Int(sqlite3_column_int(stmt, 4)),
                lastError: sqliteOptionalText(stmt, 5)
            )
        }
    }

    func removeQueueItem(id: Int64) throws {
        try open()
        try exec("DELETE FROM sync_queue WHERE id = ?;", bind: { stmt in
            sqlite3_bind_int64(stmt, 1, id)
        })
    }

    /// Drops all pending puts for a document (keep-server / discard local upload).
    func removePuts(for documentId: String) throws {
        try open()
        try exec(
            "DELETE FROM sync_queue WHERE document_id = ? AND operation = 'put';",
            bind: { stmt in sqliteBindText(stmt, 1, documentId) }
        )
    }

    func bumpQueueFailure(id: Int64, error: String) throws {
        try open()
        let message = String(error.prefix(500))
        try exec(
            """
            UPDATE sync_queue
            SET attempts = attempts + 1, last_error = ?
            WHERE id = ?;
            """,
            bind: { stmt in
                sqliteBindText(stmt, 1, message)
                sqlite3_bind_int64(stmt, 2, id)
            }
        )
    }

    func pendingQueueCount() throws -> Int {
        try open()
        let rows: [Int] = try query("SELECT COUNT(*) FROM sync_queue;") { stmt in
            Int(sqlite3_column_int(stmt, 0))
        }
        return rows.first ?? 0
    }

    // MARK: - Sync cursor

    func getSyncCursor() throws -> String? {
        try open()
        let rows: [String?] = try query(
            "SELECT value FROM sync_state WHERE key = 'since' LIMIT 1;"
        ) { stmt in
            sqliteOptionalText(stmt, 0)
        }
        return rows.first ?? nil
    }

    func setSyncCursor(_ value: String) throws {
        try open()
        try exec(
            """
            INSERT INTO sync_state (key, value) VALUES ('since', ?)
            ON CONFLICT(key) DO UPDATE SET value = excluded.value;
            """,
            bind: { stmt in sqliteBindText(stmt, 1, value) }
        )
    }
}
