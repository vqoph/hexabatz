import Foundation
import Testing
@testable import Hexabatz

@Suite("Document list thumbnail fields")
struct DocumentThumbnailCodingTests {
    @Test("Document decodes hasListThumbnail and relative URLs")
    func documentDecodesThumbnailFields() throws {
        let json = """
        {
          "id": "doc-thumb",
          "title": "With thumbnail",
          "path": "documents/doc-thumb",
          "revision": 2,
          "language": "en",
          "typography": "literata",
          "pageCount": 1,
          "hasListThumbnail": true,
          "listThumbnailLightUrl": "/api/documents/doc-thumb/thumbnail/light",
          "listThumbnailDarkUrl": "/api/documents/doc-thumb/thumbnail/dark",
          "bodyExcerpt": "Hello world",
          "createdAt": "2026-01-01T00:00:00.000Z",
          "updatedAt": "2026-01-02T00:00:00.000Z"
        }
        """.data(using: .utf8)!

        let document = try JSONCoding.makeDecoder().decode(Document.self, from: json)
        #expect(document.hasListThumbnail)
        #expect(document.listThumbnailLightUrl == "/api/documents/doc-thumb/thumbnail/light")
        #expect(document.listThumbnailDarkUrl == "/api/documents/doc-thumb/thumbnail/dark")
    }

    @Test("Document without thumbnail fields defaults hasListThumbnail to false")
    func documentDefaultsMissingThumbnailFields() throws {
        let json = """
        {
          "id": "doc-legacy",
          "title": "Legacy",
          "path": "documents/doc-legacy",
          "revision": 1,
          "createdAt": "2026-01-01T00:00:00Z",
          "updatedAt": "2026-01-01T00:00:00Z"
        }
        """.data(using: .utf8)!

        let document = try JSONCoding.makeDecoder().decode(Document.self, from: json)
        #expect(!document.hasListThumbnail)
        #expect(document.listThumbnailLightUrl == nil)
        #expect(document.listThumbnailDarkUrl == nil)
    }
}
