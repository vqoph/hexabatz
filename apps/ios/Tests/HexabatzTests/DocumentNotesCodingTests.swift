import Foundation
import Testing
@testable import Hexabatz

@Suite("DocumentNote coding")
struct DocumentNotesCodingTests {
    @Test("DocumentNote round-trips through JSONCoding")
    func documentNoteRoundTrip() throws {
        let note = sampleNote(id: "note-a", body: "Hello")
        let encoder = JSONCoding.makeEncoder()
        let data = try encoder.encode(note)
        let decoded = try JSONCoding.makeDecoder().decode(DocumentNote.self, from: data)

        #expect(decoded.id == note.id)
        #expect(decoded.body == note.body)
        #expect(abs(decoded.createdAt.timeIntervalSince(note.createdAt)) < 0.001)
        #expect(abs(decoded.updatedAt.timeIntervalSince(note.updatedAt)) < 0.001)

        let object = try JSONSerialization.jsonObject(with: data) as? [String: Any]
        #expect(object?["id"] as? String == "note-a")
        #expect(object?["body"] as? String == "Hello")
        #expect(object?["order"] == nil)
        #expect(object?["createdAt"] as? String != nil)
        #expect(object?["updatedAt"] as? String != nil)
    }

    @Test("DocumentNote ignores legacy order in JSON")
    func documentNoteIgnoresLegacyOrder() throws {
        let json = """
        {
          "id": "note-b",
          "body": "Legacy",
          "order": 0,
          "createdAt": "2026-01-01T12:00:00.000Z",
          "updatedAt": "2026-01-01T13:00:00.000Z"
        }
        """.data(using: .utf8)!
        let decoded = try JSONCoding.makeDecoder().decode(DocumentNote.self, from: json)
        #expect(decoded.id == "note-b")
        #expect(decoded.body == "Legacy")
    }

    @Test("Document decodes notes array from Nest-shaped payload")
    func documentDecodesNotes() throws {
        let json = """
        {
          "id": "doc-1",
          "title": "Draft",
          "path": "documents/doc-1",
          "revision": 3,
          "language": "en",
          "typography": "literata",
          "body": "See [1](note:note-a).",
          "notes": [
            {
              "id": "note-a",
              "body": "Cited body",
              "createdAt": "2026-01-01T00:00:00.000Z",
              "updatedAt": "2026-01-02T00:00:00.000Z"
            },
            {
              "id": "note-b",
              "body": "Also cited",
              "createdAt": "2026-01-03T00:00:00Z",
              "updatedAt": "2026-01-03T00:00:00Z"
            }
          ],
          "createdAt": "2026-01-01T00:00:00.000Z",
          "updatedAt": "2026-01-04T00:00:00.000Z"
        }
        """.data(using: .utf8)!

        let document = try JSONCoding.makeDecoder().decode(Document.self, from: json)
        #expect(document.id == "doc-1")
        #expect(document.body == "See [1](note:note-a).")
        #expect(document.notes?.count == 2)
        #expect(document.notes?[0].id == "note-a")
        #expect(document.notes?[1].id == "note-b")
    }

    @Test("Document without notes key yields nil notes")
    func documentMissingNotes() throws {
        let json = """
        {
          "id": "doc-2",
          "title": "Empty",
          "path": "documents/doc-2",
          "revision": 1,
          "createdAt": "2026-01-01T00:00:00Z",
          "updatedAt": "2026-01-01T00:00:00Z"
        }
        """.data(using: .utf8)!

        let document = try JSONCoding.makeDecoder().decode(Document.self, from: json)
        #expect(document.notes == nil)
    }

    @Test("PutDocumentRequest encodes body and notes")
    func putRequestEncodesNotes() throws {
        let request = PutDocumentRequest(
            title: "Draft",
            author: nil,
            language: "en",
            typography: "literata",
            body: "Cite [1](note:n1).",
            notes: [sampleNote(id: "n1", body: "Side")],
            clientId: "client-xyz"
        )
        let data = try JSONCoding.makeEncoder().encode(request)
        let object = try JSONSerialization.jsonObject(with: data) as? [String: Any]
        #expect(object?["body"] as? String == "Cite [1](note:n1).")
        #expect(object?["clientId"] as? String == "client-xyz")

        let notes = object?["notes"] as? [[String: Any]]
        #expect(notes?.count == 1)
        #expect(notes?[0]["id"] as? String == "n1")
        #expect(notes?[0]["body"] as? String == "Side")

        let roundTrip = try JSONCoding.makeDecoder().decode(PutDocumentRequest.self, from: data)
        #expect(roundTrip.notes?.count == 1)
        #expect(roundTrip.notes?[0].id == "n1")
        #expect(roundTrip.body == request.body)
    }

    @Test("PutDocumentRequest with nil notes omits or nulls notes key")
    func putRequestNilNotes() throws {
        let request = PutDocumentRequest(
            body: "No notes payload",
            notes: nil,
            clientId: nil
        )
        let data = try JSONCoding.makeEncoder().encode(request)
        let object = try JSONSerialization.jsonObject(with: data) as? [String: Any]
        #expect(object?["body"] as? String == "No notes payload")
        // Optional nil typically omitted by JSONEncoder.
        #expect(object?["notes"] == nil)
    }

    @Test("ResolvedNotesResult decodes core-shaped JSON via JSONCoding")
    func resolvedNotesResultDecodesCoreShape() throws {
        let json = """
        {
          "groups": [
            {
              "scope": { "type": "document" },
              "cited": [
                {
                  "id": "note-a",
                  "body": "Cited",
                  "createdAt": "2026-01-01T00:00:00.000Z",
                  "updatedAt": "2026-01-02T00:00:00.000Z",
                  "isLinked": true,
                  "displayNumber": 1,
                  "scope": { "type": "document" },
                  "linkLines": [3]
                }
              ]
            },
            {
              "scope": {
                "type": "chapter",
                "chapterLine": 5,
                "chapterTitle": "Departure"
              },
              "cited": []
            }
          ],
          "notes": [
            {
              "id": "note-a",
              "body": "Cited",
              "createdAt": "2026-01-01T00:00:00.000Z",
              "updatedAt": "2026-01-02T00:00:00.000Z",
              "isLinked": true,
              "displayNumber": 1,
              "scope": { "type": "document" },
              "linkLines": [3]
            }
          ]
        }
        """.data(using: .utf8)!

        let decoded = try JSONCoding.makeDecoder().decode(ResolvedNotesResult.self, from: json)
        #expect(decoded.notes.count == 1)
        #expect(decoded.notes[0].id == "note-a")
        #expect(decoded.notes[0].displayNumber == 1)
        #expect(decoded.notes[0].linkLines == [3])
        #expect(decoded.groups.count == 2)
        #expect(decoded.groups[0].scope.type == .document)
        #expect(decoded.groups[1].scope.type == .chapter)
        #expect(decoded.groups[1].scope.chapterLine == 5)
        #expect(decoded.groups[1].scope.chapterTitle == "Departure")
    }

    // MARK: - Helpers

    private func sampleNote(id: String, body: String) -> DocumentNote {
        DocumentNote(
            id: id,
            body: body,
            createdAt: isoDate("2026-01-01T12:00:00.000Z"),
            updatedAt: isoDate("2026-01-01T13:00:00.000Z")
        )
    }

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
