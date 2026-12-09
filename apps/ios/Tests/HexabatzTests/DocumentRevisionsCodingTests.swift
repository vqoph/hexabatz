import Foundation
import Testing
@testable import Hexabatz

@Suite("Document revision coding")
struct DocumentRevisionsCodingTests {
    @Test("DocumentRevisionCheckpoint decodes Nest-shaped payload")
    func checkpointDecodes() throws {
        let json = """
        {
          "id": "cp-1",
          "revision": 7,
          "createdAt": "2026-03-01T12:00:00.000Z",
          "createdByUserId": "user-42",
          "kind": "manual",
          "labelKey": "manual",
          "contentHash": "abc123",
          "parentCheckpointId": "cp-0",
          "byteLength": 128
        }
        """.data(using: .utf8)!

        let checkpoint = try JSONCoding.makeDecoder().decode(
            DocumentRevisionCheckpoint.self,
            from: json
        )
        #expect(checkpoint.id == "cp-1")
        #expect(checkpoint.revision == 7)
        #expect(checkpoint.createdByUserId == "user-42")
        #expect(checkpoint.kind == .manual)
        #expect(checkpoint.labelKey == .manual)
        #expect(checkpoint.contentHash == "abc123")
        #expect(checkpoint.parentCheckpointId == "cp-0")
        #expect(checkpoint.byteLength == 128)
        #expect(abs(checkpoint.createdAt.timeIntervalSince(isoDate("2026-03-01T12:00:00.000Z"))) < 0.001)
    }

    @Test("DocumentRevisionCheckpoint omits optional fields when absent")
    func checkpointOptionalFields() throws {
        let json = """
        {
          "id": "cp-2",
          "revision": 1,
          "createdAt": "2026-03-01T00:00:00Z",
          "kind": "auto",
          "labelKey": "auto",
          "contentHash": "hash",
          "byteLength": 10
        }
        """.data(using: .utf8)!

        let checkpoint = try JSONCoding.makeDecoder().decode(
            DocumentRevisionCheckpoint.self,
            from: json
        )
        #expect(checkpoint.createdByUserId == nil)
        #expect(checkpoint.parentCheckpointId == nil)
        #expect(checkpoint.kind == .auto)
        #expect(checkpoint.labelKey == .auto)
    }

    @Test("DocumentRevisionsResponse decodes checkpoints array")
    func revisionsResponseDecodes() throws {
        let json = """
        {
          "checkpoints": [
            {
              "id": "cp-newer",
              "revision": 3,
              "createdAt": "2026-03-02T00:00:00.000Z",
              "kind": "restore",
              "labelKey": "restore",
              "contentHash": "h3",
              "byteLength": 30
            },
            {
              "id": "cp-older",
              "revision": 2,
              "createdAt": "2026-03-01T00:00:00.000Z",
              "kind": "auto",
              "labelKey": "auto",
              "contentHash": "h2",
              "byteLength": 20
            }
          ]
        }
        """.data(using: .utf8)!

        let response = try JSONCoding.makeDecoder().decode(
            DocumentRevisionsResponse.self,
            from: json
        )
        #expect(response.checkpoints.count == 2)
        #expect(response.checkpoints[0].id == "cp-newer")
        #expect(response.checkpoints[0].kind == .restore)
        #expect(response.checkpoints[1].id == "cp-older")
        #expect(response.checkpoints[1].revision == 2)
    }

    @Test("DocumentRevisionSnapshotResponse decodes body, notes, and encoding")
    func snapshotResponseDecodes() throws {
        let json = """
        {
          "checkpoint": {
            "id": "cp-snap",
            "revision": 5,
            "createdAt": "2026-03-01T15:00:00.000Z",
            "kind": "manual",
            "labelKey": "manual",
            "contentHash": "snap-hash",
            "byteLength": 42
          },
          "body": "# Title\\n\\nSee [1](note:n1).",
          "notes": [
            {
              "id": "n1",
              "body": "Sidecar",
              "order": 0,
              "createdAt": "2026-03-01T14:00:00.000Z",
              "updatedAt": "2026-03-01T14:30:00.000Z"
            }
          ],
          "payloadEncoding": "utf8-plain"
        }
        """.data(using: .utf8)!

        let snapshot = try JSONCoding.makeDecoder().decode(
            DocumentRevisionSnapshotResponse.self,
            from: json
        )
        #expect(snapshot.checkpoint.id == "cp-snap")
        #expect(snapshot.checkpoint.revision == 5)
        #expect(snapshot.body == "# Title\n\nSee [1](note:n1).")
        #expect(snapshot.notes.count == 1)
        #expect(snapshot.notes[0].id == "n1")
        #expect(snapshot.notes[0].body == "Sidecar")
        #expect(snapshot.codex == nil)
        #expect(snapshot.payloadEncoding == .utf8Plain)
    }

    @Test("DocumentRevisionSnapshotResponse decodes optional codex when present")
    func snapshotResponseDecodesCodex() throws {
        let json = """
        {
          "checkpoint": {
            "id": "cp-codex",
            "revision": 8,
            "createdAt": "2026-03-01T15:00:00.000Z",
            "kind": "manual",
            "labelKey": "manual",
            "contentHash": "codex-hash",
            "byteLength": 99
          },
          "body": "# Restored",
          "notes": [],
          "codex": {
            "cards": [
              {
                "id": "c1",
                "title": "Hero",
                "body": "",
                "createdAt": "2026-03-01T14:00:00.000Z",
                "updatedAt": "2026-03-01T14:30:00.000Z",
                "order": 0
              }
            ],
            "relations": []
          },
          "payloadEncoding": "utf8-plain"
        }
        """.data(using: .utf8)!

        let snapshot = try JSONCoding.makeDecoder().decode(
            DocumentRevisionSnapshotResponse.self,
            from: json
        )
        #expect(snapshot.codex?.cards.map(\.id) == ["c1"])
        #expect(snapshot.codex?.cards.first?.title == "Hero")
        #expect(snapshot.codex?.relations.isEmpty == true)
    }

    @Test("Document restore payload decodes optional codex")
    func documentDecodesOptionalCodex() throws {
        let withCodex = """
        {
          "id": "doc-1",
          "title": "T",
          "path": "t.md",
          "revision": 3,
          "language": "en",
          "documentType": "publication",
          "typography": "literata",
          "pageLayout": { "preset": "a4" },
          "pageCount": 1,
          "hasListThumbnail": false,
          "body": "# Hi",
          "notes": [],
          "codex": { "cards": [], "relations": [] },
          "createdAt": "2026-03-01T14:00:00.000Z",
          "updatedAt": "2026-03-01T14:30:00.000Z"
        }
        """.data(using: .utf8)!
        let decoded = try JSONCoding.makeDecoder().decode(Document.self, from: withCodex)
        #expect(decoded.codex?.cards.isEmpty == true)
        #expect(decoded.codex?.relations.isEmpty == true)

        let legacy = """
        {
          "id": "doc-2",
          "title": "T",
          "path": "t.md",
          "revision": 2,
          "language": "en",
          "documentType": "publication",
          "typography": "literata",
          "pageLayout": { "preset": "a4" },
          "pageCount": 1,
          "hasListThumbnail": false,
          "body": "# Hi",
          "notes": [],
          "createdAt": "2026-03-01T14:00:00.000Z",
          "updatedAt": "2026-03-01T14:30:00.000Z"
        }
        """.data(using: .utf8)!
        let legacyDoc = try JSONCoding.makeDecoder().decode(Document.self, from: legacy)
        #expect(legacyDoc.codex == nil)
    }

    @Test("PutDocumentRequest encodes checkpointMode when set")
    func putRequestEncodesCheckpointMode() throws {
        let request = PutDocumentRequest(
            title: nil,
            author: nil,
            language: nil,
            typography: nil,
            pageLayout: nil,
            body: "Hello",
            notes: nil,
            clientId: "client-1",
            checkpointMode: .manual
        )
        let data = try JSONCoding.makeEncoder().encode(request)
        let object = try JSONSerialization.jsonObject(with: data) as? [String: Any]
        #expect(object?["body"] as? String == "Hello")
        #expect(object?["clientId"] as? String == "client-1")
        #expect(object?["checkpointMode"] as? String == "manual")

        let roundTrip = try JSONCoding.makeDecoder().decode(PutDocumentRequest.self, from: data)
        #expect(roundTrip.checkpointMode == .manual)
        #expect(roundTrip.body == "Hello")
    }

    @Test("PutDocumentRequest omits nil checkpointMode")
    func putRequestOmitsNilCheckpointMode() throws {
        let request = PutDocumentRequest(
            title: nil,
            author: nil,
            language: nil,
            typography: nil,
            pageLayout: nil,
            body: "No mode",
            notes: nil,
            clientId: nil,
            checkpointMode: nil
        )
        let data = try JSONCoding.makeEncoder().encode(request)
        let object = try JSONSerialization.jsonObject(with: data) as? [String: Any]
        #expect(object?["body"] as? String == "No mode")
        #expect(object?["checkpointMode"] == nil)
    }

    @Test("PutDocumentCodexRequest encodes cards, relations, and checkpointMode")
    func putCodexRequestEncodesCheckpointMode() throws {
        let created = Date(timeIntervalSince1970: 1_700_000_000)
        let request = PutDocumentCodexRequest(
            cards: [
                CodexCard(
                    id: "c1",
                    title: "Hero",
                    body: "Origin",
                    createdAt: created,
                    updatedAt: created
                ),
            ],
            relations: [
                CodexRelation(id: "r1", sourceId: "c1", targetId: "c2", label: "link"),
            ],
            checkpointMode: .manual
        )
        let data = try JSONCoding.makeEncoder().encode(request)
        let object = try JSONSerialization.jsonObject(with: data) as? [String: Any]
        #expect(object?["checkpointMode"] as? String == "manual")
        let cards = object?["cards"] as? [[String: Any]]
        #expect(cards?.count == 1)
        #expect(cards?[0]["id"] as? String == "c1")
        let relations = object?["relations"] as? [[String: Any]]
        #expect(relations?.count == 1)
        #expect(relations?[0]["id"] as? String == "r1")

        let roundTrip = try JSONCoding.makeDecoder().decode(PutDocumentCodexRequest.self, from: data)
        #expect(roundTrip.checkpointMode == .manual)
        #expect(roundTrip.cards.map(\.id) == ["c1"])
        #expect(roundTrip.relations.map(\.id) == ["r1"])
    }

    @Test("PutDocumentCodexRequest omits nil checkpointMode")
    func putCodexRequestOmitsNilCheckpointMode() throws {
        let request = PutDocumentCodexRequest(
            codex: .empty,
            checkpointMode: nil
        )
        let data = try JSONCoding.makeEncoder().encode(request)
        let object = try JSONSerialization.jsonObject(with: data) as? [String: Any]
        #expect(object?["cards"] as? [Any] != nil)
        #expect(object?["relations"] as? [Any] != nil)
        #expect(object?["checkpointMode"] == nil)
    }

    @Test("DocumentRevisionHeaders prefers X-Document-Revision over ETag")
    func revisionHeadersPreferXDocumentRevision() throws {
        let url = try #require(URL(string: "https://example.test/documents/1/codex"))
        let response = try #require(
            HTTPURLResponse(
                url: url,
                statusCode: 200,
                httpVersion: "HTTP/1.1",
                headerFields: [
                    "ETag": "\"9\"",
                    "X-Document-Revision": "12",
                ]
            )
        )
        #expect(DocumentRevisionHeaders.parseRevision(from: response) == 12)
    }

    @Test("DocumentRevisionHeaders parses quoted ETag when X-Document-Revision absent")
    func revisionHeadersParseQuotedETag() throws {
        let url = try #require(URL(string: "https://example.test/documents/1/codex"))
        let response = try #require(
            HTTPURLResponse(
                url: url,
                statusCode: 200,
                httpVersion: "HTTP/1.1",
                headerFields: [
                    "ETag": "\"7\"",
                ]
            )
        )
        #expect(DocumentRevisionHeaders.parseRevision(from: response) == 7)
    }

    @Test("CheckpointMode and DocumentRevisionKind raw values match API enums")
    func enumRawValues() {
        #expect(CheckpointMode.auto.rawValue == "auto")
        #expect(CheckpointMode.manual.rawValue == "manual")
        #expect(CheckpointMode.skip.rawValue == "skip")
        #expect(DocumentRevisionKind.auto.rawValue == "auto")
        #expect(DocumentRevisionKind.manual.rawValue == "manual")
        #expect(DocumentRevisionKind.restore.rawValue == "restore")
        #expect(DocumentRevisionPayloadEncoding.utf8Plain.rawValue == "utf8-plain")
    }

    // MARK: - Helpers

    private func isoDate(_ raw: String) -> Date {
        let fractional = ISO8601DateFormatter()
        fractional.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        if let date = fractional.date(from: raw) { return date }
        let plain = ISO8601DateFormatter()
        plain.formatOptions = [.withInternetDateTime]
        guard let date = plain.date(from: raw) else {
            preconditionFailure("invalid ISO date: \(raw)")
        }
        return date
    }
}
