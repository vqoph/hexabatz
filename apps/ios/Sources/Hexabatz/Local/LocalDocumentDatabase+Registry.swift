import Foundation
import SQLite3

extension LocalDocumentDatabase {
    // MARK: - Registry

    func upsertRegistry(_ record: LocalDocumentRecord) throws {
        try open()
        let serverUpdated = record.serverUpdatedAt.map(SyncDateFormat.string(from:))
        let localUpdated = SyncDateFormat.string(from: record.localUpdatedAt)
        let created = SyncDateFormat.string(from: record.createdAt)
        let updated = SyncDateFormat.string(from: record.updatedAt)
        try exec(
            """
            INSERT INTO documents_registry (
              id, title, path, revision, author, language, document_type, typography, page_layout, body_excerpt,
              has_list_thumbnail, list_thumbnail_light_url, list_thumbnail_dark_url, list_preview_input_hash,
              client_id, server_updated_at, local_updated_at, dirty, created_at, updated_at, editor_addons
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              title = excluded.title,
              path = excluded.path,
              revision = excluded.revision,
              author = excluded.author,
              language = excluded.language,
              document_type = excluded.document_type,
              typography = excluded.typography,
              page_layout = excluded.page_layout,
              body_excerpt = excluded.body_excerpt,
              has_list_thumbnail = excluded.has_list_thumbnail,
              list_thumbnail_light_url = excluded.list_thumbnail_light_url,
              list_thumbnail_dark_url = excluded.list_thumbnail_dark_url,
              list_preview_input_hash = excluded.list_preview_input_hash,
              client_id = excluded.client_id,
              server_updated_at = excluded.server_updated_at,
              local_updated_at = excluded.local_updated_at,
              dirty = excluded.dirty,
              updated_at = excluded.updated_at,
              editor_addons = excluded.editor_addons;
            """,
            bind: { stmt in
                sqliteBindText(stmt, 1, record.id)
                sqliteBindText(stmt, 2, record.title)
                sqliteBindText(stmt, 3, record.path)
                sqlite3_bind_int64(stmt, 4, Int64(record.revision))
                sqliteBindOptionalText(stmt, 5, record.author)
                sqliteBindText(stmt, 6, record.language)
                sqliteBindText(stmt, 7, record.documentType)
                sqliteBindText(stmt, 8, record.typography)
                sqliteBindText(stmt, 9, record.pageLayout.jsonStorageValue)
                sqliteBindOptionalText(stmt, 10, record.bodyExcerpt)
                sqlite3_bind_int(stmt, 11, record.hasListThumbnail ? 1 : 0)
                sqliteBindOptionalText(stmt, 12, record.listThumbnailLightUrl)
                sqliteBindOptionalText(stmt, 13, record.listThumbnailDarkUrl)
                sqliteBindOptionalText(stmt, 14, record.listPreviewInputHash)
                sqliteBindOptionalText(stmt, 15, record.clientId)
                sqliteBindOptionalText(stmt, 16, serverUpdated)
                sqliteBindText(stmt, 17, localUpdated)
                sqlite3_bind_int(stmt, 18, record.dirty ? 1 : 0)
                sqliteBindText(stmt, 19, created)
                sqliteBindText(stmt, 20, updated)
                sqliteBindText(stmt, 21, record.editorAddons.jsonStorageValue)
            }
        )
        try upsertFTS(id: record.id, title: record.title, body: record.bodyExcerpt ?? "")
    }

    func listRegistry() throws -> [LocalDocumentRecord] {
        try open()
        return try query(
            """
            SELECT id, title, path, revision, author, language, document_type, typography, page_layout, body_excerpt,
                   has_list_thumbnail, list_thumbnail_light_url, list_thumbnail_dark_url, list_preview_input_hash,
                   client_id, server_updated_at, local_updated_at, dirty, created_at, updated_at, editor_addons
            FROM documents_registry
            ORDER BY updated_at DESC;
            """
        ) { stmt in
            sqliteMapRecord(stmt)
        }
    }

    func getRegistry(id: String) throws -> LocalDocumentRecord? {
        try open()
        let rows: [LocalDocumentRecord] = try query(
            """
            SELECT id, title, path, revision, author, language, document_type, typography, page_layout, body_excerpt,
                   has_list_thumbnail, list_thumbnail_light_url, list_thumbnail_dark_url, list_preview_input_hash,
                   client_id, server_updated_at, local_updated_at, dirty, created_at, updated_at, editor_addons
            FROM documents_registry WHERE id = ? LIMIT 1;
            """,
            bind: { stmt in sqliteBindText(stmt, 1, id) }
        ) { stmt in
            sqliteMapRecord(stmt)
        }
        return rows.first
    }

    func deleteRegistry(id: String) throws {
        try open()
        try exec("DELETE FROM documents_fts WHERE document_id = ?;", bind: { stmt in
            sqliteBindText(stmt, 1, id)
        })
        try exec("DELETE FROM sync_queue WHERE document_id = ?;", bind: { stmt in
            sqliteBindText(stmt, 1, id)
        })
        try exec("DELETE FROM documents_registry WHERE id = ?;", bind: { stmt in
            sqliteBindText(stmt, 1, id)
        })
    }

    func markClean(id: String, revision: Int, serverUpdatedAt: Date) throws {
        try open()
        let stamp = SyncDateFormat.string(from: serverUpdatedAt)
        try exec(
            """
            UPDATE documents_registry
            SET dirty = 0, revision = ?, server_updated_at = ?, updated_at = ?
            WHERE id = ?;
            """,
            bind: { stmt in
                sqlite3_bind_int64(stmt, 1, Int64(revision))
                sqliteBindText(stmt, 2, stamp)
                sqliteBindText(stmt, 3, stamp)
                sqliteBindText(stmt, 4, id)
            }
        )
    }

    func searchFTS(_ queryText: String) throws -> [String] {
        try open()
        let trimmed = queryText.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return [] }
        let safe = trimmed.replacingOccurrences(of: "\"", with: "\"\"")
        return try query(
            "SELECT document_id FROM documents_fts WHERE documents_fts MATCH ? LIMIT 100;",
            bind: { stmt in sqliteBindText(stmt, 1, "\"\(safe)\"") }
        ) { stmt in
            String(cString: sqlite3_column_text(stmt, 0))
        }
    }
}
