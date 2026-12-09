import Foundation
import Testing
@testable import Hexabatz

@Suite("LocalDocumentFileStore codex")
struct LocalDocumentCodexStoreTests {
    @Test("writeCodex/readCodex round-trip preserves relations and position")
    func codexRoundTrip() async throws {
        let store = LocalDocumentFileStore()
        let id = "codex-test-\(UUID().uuidString.lowercased())"
        defer {
            try? FileManager.default.removeItem(at: LocalDocumentPaths.documentDirectory(id: id))
        }

        let created = Date(timeIntervalSince1970: 1_700_000_000)
        let codex = CodexFile(
            cards: [
                CodexCard(
                    id: "c1",
                    title: "A",
                    body: "Body A",
                    kind: "legacy",
                    layer: .fabula,
                    tags: ["Tag"],
                    position: CodexCardPosition(x: 10, y: 20),
                    order: 1,
                    createdAt: created,
                    updatedAt: created
                ),
            ],
            relations: [
                CodexRelation(id: "r1", sourceId: "c1", targetId: "c2", label: "link"),
            ]
        )

        try await store.writeCodex(id: id, codex: codex)
        let loaded = try await store.readCodex(id: id)

        #expect(loaded.cards.count == 1)
        #expect(loaded.cards[0].id == "c1")
        #expect(loaded.cards[0].kind == nil) // normalized on write
        #expect(loaded.cards[0].tags == ["Tag", "Legacy"])
        #expect(loaded.cards[0].position?.x == 10)
        #expect(loaded.cards[0].position?.y == 20)
        #expect(loaded.relations.map(\.id) == ["r1"])

        let url = LocalDocumentPaths.codexURL(id: id)
        #expect(FileManager.default.fileExists(atPath: url.path))
    }

    @Test("missing codex.json reads as empty file")
    func missingCodexFile() async throws {
        let store = LocalDocumentFileStore()
        let id = "codex-missing-\(UUID().uuidString.lowercased())"
        defer {
            try? FileManager.default.removeItem(at: LocalDocumentPaths.documentDirectory(id: id))
        }

        try FileManager.default.createDirectory(
            at: LocalDocumentPaths.documentDirectory(id: id),
            withIntermediateDirectories: true
        )
        let loaded = try await store.readCodex(id: id)
        #expect(loaded.cards.isEmpty)
        #expect(loaded.relations.isEmpty)
    }

    @Test("materialize preserves existing dirty Codex and does not wipe codex.json")
    func materializePreservesCodex() async throws {
        let store = LocalDocumentFileStore()
        let id = "codex-materialize-\(UUID().uuidString.lowercased())"
        defer {
            try? FileManager.default.removeItem(at: LocalDocumentPaths.documentDirectory(id: id))
        }

        let created = Date(timeIntervalSince1970: 1_700_000_000)
        let initial = Document(
            id: id,
            title: "T",
            path: "documents/\(id)",
            revision: 1,
            body: "Body",
            createdAt: created,
            updatedAt: created
        )
        try await store.materialize(initial, clientId: "c1")

        let localCodex = CodexFile(
            cards: [
                CodexCard(
                    id: "keep",
                    title: "Local",
                    body: "Dirty",
                    createdAt: created,
                    updatedAt: created
                ),
            ],
            relations: []
        )
        try await store.writeCodex(id: id, codex: localCodex)

        var meta = try await store.readMeta(id: id)!
        meta.codexDirty = true
        try await store.write(id: id, content: "Body", meta: meta)

        let next = Document(
            id: id,
            title: "T2",
            path: "documents/\(id)",
            revision: 2,
            body: "Body 2",
            createdAt: created,
            updatedAt: created
        )
        try await store.materialize(next, clientId: "c1")

        #expect(try await store.readCodex(id: id).cards.map(\.id) == ["keep"])
        #expect(try await store.readMeta(id: id)?.codexDirty == true)
        #expect(try await store.readContent(id: id) == "Body 2")
    }
}
