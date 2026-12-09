import Foundation
import HexabatzCore

/// Sidecar note resolve / renumber via hexabatz-core UniFFI.
enum DocumentNotes {
    static func resolveDocumentNotes(
        markdown: String,
        notes records: [DocumentNote]
    ) -> ResolvedNotesResult {
        guard let recordsJson = encodeRecords(records) else {
            return .empty
        }
        let raw = ffiResolveDocumentNotesJson(markdown: markdown, recordsJson: recordsJson)
        return decodeResolved(raw) ?? .empty
    }

    static func renumberNoteLinks(
        markdown: String,
        notes records: [DocumentNote]
    ) -> String {
        guard let recordsJson = encodeRecords(records) else {
            return markdown
        }
        return ffiRenumberNoteLinksJson(markdown: markdown, recordsJson: recordsJson)
    }

    static func findResolvedNote(
        in result: ResolvedNotesResult,
        noteId: String
    ) -> ResolvedDocumentNote? {
        result.notes.first { $0.id == noteId }
    }

    static func buildNoteDisplayMap(
        markdown: String,
        notes records: [DocumentNote]
    ) -> [String: Int] {
        let result = resolveDocumentNotes(markdown: markdown, notes: records)
        var map: [String: Int] = [:]
        for note in result.notes {
            if note.isLinked, let displayNumber = note.displayNumber {
                map[note.id] = displayNumber
            }
        }
        return map
    }

    // MARK: - JSON

    private static func encodeRecords(_ records: [DocumentNote]) -> String? {
        guard let data = try? JSONCoding.makeEncoder().encode(records) else {
            return nil
        }
        return String(data: data, encoding: .utf8)
    }

    private static func decodeResolved(_ raw: String) -> ResolvedNotesResult? {
        guard let data = raw.data(using: .utf8) else { return nil }
        return try? JSONCoding.makeDecoder().decode(ResolvedNotesResult.self, from: data)
    }
}
