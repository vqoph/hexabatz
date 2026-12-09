import Foundation
import Testing
@testable import Hexabatz

@Suite("Codex sync dirty flag")
struct CodexSyncDirtyTests {
    @Test("LocalDocumentMeta round-trips codexDirty and pendingCodexCheckpointMode")
    func metaRoundTripsCodexDirty() throws {
        let meta = LocalDocumentMeta(
            id: "doc-1",
            title: "Draft",
            revision: 3,
            updatedAt: "2026-01-01T00:00:00.000Z",
            author: nil,
            language: "en",
            documentType: "publication",
            typography: "literata",
            pageLayout: nil,
            clientId: "client-1",
            notesDirty: false,
            codexDirty: true,
            pendingCheckpointMode: nil,
            pendingCodexCheckpointMode: .manual
        )
        let data = try JSONCoding.makeEncoder().encode(meta)
        let decoded = try JSONCoding.makeDecoder().decode(LocalDocumentMeta.self, from: data)
        #expect(decoded.codexDirty == true)
        #expect(decoded.pendingCodexCheckpointMode == .manual)

        let object = try JSONSerialization.jsonObject(with: data) as? [String: Any]
        #expect(object?["codexDirty"] as? Bool == true)
        #expect(object?["pendingCodexCheckpointMode"] as? String == "manual")
    }

    @Test("Older meta.json without pendingCodexCheckpointMode decodes as nil")
    func legacyMetaOmitsCodexCheckpointMode() throws {
        let json = """
        {
          "id": "doc-1",
          "title": "Draft",
          "revision": 1,
          "updatedAt": "2026-01-01T00:00:00.000Z",
          "codexDirty": true
        }
        """.data(using: .utf8)!
        let decoded = try JSONCoding.makeDecoder().decode(LocalDocumentMeta.self, from: json)
        #expect(decoded.codexDirty == true)
        #expect(decoded.pendingCodexCheckpointMode == nil)
    }

    @Test("writing Codex with dirty meta is the drain precondition for putCodex")
    func dirtyMetaIsDrainPrecondition() async throws {
        let files = LocalDocumentFileStore()
        let id = "codex-dirty-\(UUID().uuidString.lowercased())"
        defer {
            try? FileManager.default.removeItem(at: LocalDocumentPaths.documentDirectory(id: id))
        }

        let created = Date(timeIntervalSince1970: 1_700_000_000)
        let doc = Document(
            id: id,
            title: "T",
            path: "documents/\(id)",
            revision: 1,
            body: "Body",
            createdAt: created,
            updatedAt: created
        )
        try await files.materialize(doc, clientId: "c1")

        let codex = CodexFile(
            cards: [
                CodexCard(
                    id: "c1",
                    title: "Note",
                    body: "Body",
                    createdAt: created,
                    updatedAt: created
                ),
            ],
            relations: []
        )
        try await files.writeCodex(id: id, codex: codex)
        var meta = try await files.readMeta(id: id)!
        meta.codexDirty = true
        meta.pendingCodexCheckpointMode = .auto
        try await files.write(id: id, content: "Body", meta: meta)

        #expect(try await files.readMeta(id: id)?.codexDirty == true)
        #expect(try await files.readMeta(id: id)?.pendingCodexCheckpointMode == .auto)
        #expect(try await files.readCodex(id: id).cards.map(\.id) == ["c1"])

        // Clear path used after successful putCodex in DocumentSyncEngine.flushCodexIfDirty.
        meta.codexDirty = false
        meta.pendingCodexCheckpointMode = nil
        meta.revision = 2
        try await files.write(id: id, content: "Body", meta: meta)
        #expect(try await files.readMeta(id: id)?.codexDirty == false)
        #expect(try await files.readMeta(id: id)?.pendingCodexCheckpointMode == nil)
        #expect(try await files.readMeta(id: id)?.revision == 2)
    }

    @Test("manual Codex checkpoint mode coalesces over pending auto")
    func manualCodexModeCoalescesOverAuto() {
        #expect(
            CheckpointMode.coalescePending(existing: .auto, incoming: .manual) == .manual
        )
        #expect(
            CheckpointMode.coalescePending(existing: .manual, incoming: .auto) == .manual
        )
    }

    @Test("body materialize preserves pendingCodexCheckpointMode")
    func materializePreservesCodexCheckpointMode() async throws {
        let files = LocalDocumentFileStore()
        let id = "codex-mode-\(UUID().uuidString.lowercased())"
        defer {
            try? FileManager.default.removeItem(at: LocalDocumentPaths.documentDirectory(id: id))
        }

        let created = Date(timeIntervalSince1970: 1_700_000_000)
        let doc = Document(
            id: id,
            title: "T",
            path: "documents/\(id)",
            revision: 1,
            body: "Body",
            createdAt: created,
            updatedAt: created
        )
        try await files.materialize(doc, clientId: "c1")
        var meta = try await files.readMeta(id: id)!
        meta.codexDirty = true
        meta.pendingCodexCheckpointMode = .manual
        try await files.write(id: id, content: "Body", meta: meta)

        var refreshed = doc
        refreshed.revision = 4
        refreshed.body = "Updated body"
        try await files.materialize(refreshed, clientId: "c1")

        let after = try await files.readMeta(id: id)
        #expect(after?.revision == 4)
        #expect(after?.codexDirty == true)
        #expect(after?.pendingCodexCheckpointMode == .manual)
        #expect(after?.pendingCheckpointMode == nil)
    }
}

@Suite("Codex capability gate")
struct CodexCapabilityGateTests {
    @Test("publication shows Codex; plain and poem hide it")
    func documentTypeGate() {
        #expect(HexabatzCoreBridge.canDocumentHaveCodex(documentType: "publication"))
        #expect(!HexabatzCoreBridge.canDocumentHaveCodex(documentType: "plain"))
        #expect(!HexabatzCoreBridge.canDocumentHaveCodex(documentType: "poem"))
        #expect(!HexabatzCoreBridge.canDocumentHaveCodex(documentType: "unknown"))
    }

    @Test("EditorStore.canHaveCodex follows document type")
    @MainActor
    func storeCanHaveCodex() {
        let store = EditorStore()
        store.applyMetadata(
            title: "T",
            author: nil,
            language: "en",
            documentType: "publication",
            typography: DocumentTypography.default.rawValue,
            pageLayout: .default,
            editorAddons: .default
        )
        #expect(store.canHaveCodex)

        store.applyMetadata(
            title: "T",
            author: nil,
            language: "en",
            documentType: "plain",
            typography: DocumentTypography.default.rawValue,
            pageLayout: .default,
            editorAddons: .default
        )
        #expect(!store.canHaveCodex)

        store.applyMetadata(
            title: "T",
            author: nil,
            language: "en",
            documentType: "poem",
            typography: DocumentTypography.default.rawValue,
            pageLayout: .default,
            editorAddons: .default
        )
        #expect(!store.canHaveCodex)
    }
}
