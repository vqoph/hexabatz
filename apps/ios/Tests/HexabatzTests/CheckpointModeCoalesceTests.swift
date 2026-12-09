import Foundation
import Testing
@testable import Hexabatz

@Suite("CheckpointMode coalescePending")
struct CheckpointModeCoalesceTests {
    @Test("Nil existing takes incoming")
    func nilExistingTakesIncoming() {
        #expect(CheckpointMode.coalescePending(existing: nil, incoming: .auto) == .auto)
        #expect(CheckpointMode.coalescePending(existing: nil, incoming: .manual) == .manual)
        #expect(CheckpointMode.coalescePending(existing: nil, incoming: .skip) == .skip)
    }

    @Test("Manual wins over auto either direction")
    func manualWinsOverAuto() {
        #expect(CheckpointMode.coalescePending(existing: .auto, incoming: .manual) == .manual)
        #expect(CheckpointMode.coalescePending(existing: .manual, incoming: .auto) == .manual)
        #expect(CheckpointMode.coalescePending(existing: .manual, incoming: .manual) == .manual)
    }

    @Test("Manual wins over skip")
    func manualWinsOverSkip() {
        #expect(CheckpointMode.coalescePending(existing: .skip, incoming: .manual) == .manual)
        #expect(CheckpointMode.coalescePending(existing: .manual, incoming: .skip) == .manual)
    }

    @Test("Auto over auto stays auto")
    func autoOverAuto() {
        #expect(CheckpointMode.coalescePending(existing: .auto, incoming: .auto) == .auto)
    }

    @Test("Non-manual incoming replaces non-manual existing")
    func nonManualReplacesNonManual() {
        #expect(CheckpointMode.coalescePending(existing: .auto, incoming: .skip) == .skip)
        #expect(CheckpointMode.coalescePending(existing: .skip, incoming: .auto) == .auto)
    }

    @Test("LocalDocumentMeta round-trips pendingCheckpointMode")
    func metaRoundTripsPendingMode() throws {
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
            pendingCheckpointMode: .manual
        )
        let data = try JSONCoding.makeEncoder().encode(meta)
        let decoded = try JSONCoding.makeDecoder().decode(LocalDocumentMeta.self, from: data)
        #expect(decoded.pendingCheckpointMode == .manual)

        let object = try JSONSerialization.jsonObject(with: data) as? [String: Any]
        #expect(object?["pendingCheckpointMode"] as? String == "manual")
    }

    @Test("Older meta.json without pendingCheckpointMode decodes as nil")
    func legacyMetaOmitsPending() throws {
        let json = """
        {
          "id": "doc-1",
          "title": "Draft",
          "revision": 1,
          "updatedAt": "2026-01-01T00:00:00.000Z"
        }
        """.data(using: .utf8)!
        let decoded = try JSONCoding.makeDecoder().decode(LocalDocumentMeta.self, from: json)
        #expect(decoded.pendingCheckpointMode == nil)
    }
}
