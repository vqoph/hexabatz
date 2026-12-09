import Foundation
import Testing
@testable import Hexabatz

@Suite("LocalDocumentFileStore notes")
struct LocalDocumentNotesStoreTests {
    @Test("writeNotes/readNotes round-trip notes.json")
    func notesRoundTrip() async throws {
        let store = LocalDocumentFileStore()
        let id = "notes-test-\(UUID().uuidString.lowercased())"
        defer {
            try? FileManager.default.removeItem(at: LocalDocumentPaths.documentDirectory(id: id))
        }

        let notes = [
            DocumentNote(
                id: "n1",
                body: "First",
                createdAt: Date(timeIntervalSince1970: 1_700_000_000),
                updatedAt: Date(timeIntervalSince1970: 1_700_000_100)
            ),
            DocumentNote(
                id: "n2",
                body: "Second",
                createdAt: Date(timeIntervalSince1970: 1_700_000_200),
                updatedAt: Date(timeIntervalSince1970: 1_700_000_300)
            ),
        ]

        try await store.writeNotes(id: id, notes: notes)
        let loaded = try await store.readNotes(id: id)
        #expect(loaded.count == 2)
        #expect(loaded[0].id == "n1")
        #expect(loaded[0].body == "First")
        #expect(loaded[1].id == "n2")

        let notesURL = LocalDocumentPaths.documentDirectory(id: id).appendingPathComponent("notes.json")
        let raw = try Data(contentsOf: notesURL)
        let object = try JSONSerialization.jsonObject(with: raw) as? [String: Any]
        let encodedNotes = object?["notes"] as? [[String: Any]]
        #expect(encodedNotes?.count == 2)
        #expect(encodedNotes?[0]["id"] as? String == "n1")
    }

    @Test("missing notes.json reads as empty array")
    func missingNotesFile() async throws {
        let store = LocalDocumentFileStore()
        let id = "notes-missing-\(UUID().uuidString.lowercased())"
        defer {
            try? FileManager.default.removeItem(at: LocalDocumentPaths.documentDirectory(id: id))
        }

        // Ensure document dir exists without notes.json
        try FileManager.default.createDirectory(
            at: LocalDocumentPaths.documentDirectory(id: id),
            withIntermediateDirectories: true
        )
        let loaded = try await store.readNotes(id: id)
        #expect(loaded.isEmpty)
    }

    @Test("materialize writes notes when present and leaves them when nil")
    func materializeNotesBehavior() async throws {
        let store = LocalDocumentFileStore()
        let id = "notes-materialize-\(UUID().uuidString.lowercased())"
        defer {
            try? FileManager.default.removeItem(at: LocalDocumentPaths.documentDirectory(id: id))
        }

        let created = Date(timeIntervalSince1970: 1_700_000_000)
        let withNotes = Document(
            id: id,
            title: "T",
            path: "documents/\(id)",
            revision: 1,
            body: "Body",
            notes: [
                DocumentNote(
                    id: "keep-me",
                    body: "Local note",
                    createdAt: created,
                    updatedAt: created
                ),
            ],
            createdAt: created,
            updatedAt: created
        )
        try await store.materialize(withNotes, clientId: "c1")
        #expect(try await store.readNotes(id: id).map(\.id) == ["keep-me"])

        let withoutNotes = Document(
            id: id,
            title: "T2",
            path: "documents/\(id)",
            revision: 2,
            body: "Body 2",
            notes: nil,
            createdAt: created,
            updatedAt: created
        )
        try await store.materialize(withoutNotes, clientId: "c1")
        // nil notes must not wipe existing notes.json (offline conflict stub).
        #expect(try await store.readNotes(id: id).map(\.id) == ["keep-me"])
        #expect(try await store.readContent(id: id) == "Body 2")
    }
}
