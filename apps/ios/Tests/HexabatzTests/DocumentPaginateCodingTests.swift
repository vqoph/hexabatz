import Foundation
import Testing
@testable import Hexabatz

@Suite("Document pagination coding")
struct DocumentPaginateCodingTests {
    @Test("Document decodes pageCount and pageBreaks from Nest-shaped payload")
    func documentDecodesPageCountAndBreaks() throws {
        let json = """
        {
          "id": "doc-1",
          "title": "Draft",
          "path": "documents/doc-1",
          "revision": 3,
          "language": "en",
          "typography": "literata",
          "pageLayout": { "preset": "pocket" },
          "pageCount": 17,
          "pageBreaks": [
            { "pos": 120, "trailingSpacePx": 40.5 },
            { "pos": 480, "trailingSpacePx": 12 }
          ],
          "body": "Hello",
          "createdAt": "2026-01-01T00:00:00.000Z",
          "updatedAt": "2026-01-04T00:00:00.000Z"
        }
        """.data(using: .utf8)!

        let document = try JSONCoding.makeDecoder().decode(Document.self, from: json)
        #expect(document.pageCount == 17)
        #expect(document.pageBreaks?.count == 2)
        #expect(document.pageBreaks?[0].pos == 120)
        #expect(document.pageBreaks?[0].trailingSpacePx == 40.5)
        #expect(document.pageBreaks?[1].pos == 480)
        #expect(document.pageBreaks?[1].trailingSpacePx == 12)
    }

    @Test("Document missing pageCount defaults to 1")
    func documentMissingPageCountDefaults() throws {
        let json = """
        {
          "id": "doc-2",
          "title": "Legacy",
          "path": "documents/doc-2",
          "revision": 1,
          "createdAt": "2026-01-01T00:00:00Z",
          "updatedAt": "2026-01-01T00:00:00Z"
        }
        """.data(using: .utf8)!

        let document = try JSONCoding.makeDecoder().decode(Document.self, from: json)
        #expect(document.pageCount == 1)
        #expect(document.pageBreaks == nil)
    }

    @Test("PaginateDocumentResponse decodes mock API payload")
    func paginateResponseDecodes() throws {
        let json = """
        {
          "pageCount": 3,
          "breaks": [
            { "pos": 10, "trailingSpacePx": 8 },
            { "pos": 55, "trailingSpacePx": 0 }
          ]
        }
        """.data(using: .utf8)!

        let response = try JSONCoding.makeDecoder().decode(
            PaginateDocumentResponse.self,
            from: json
        )
        #expect(response.pageCount == 3)
        #expect(response.breaks.count == 2)
        #expect(response.breaks[0].pos == 10)
        #expect(response.breaks[1].pos == 55)
        #expect(response.pageCount == response.breaks.count + 1)
    }

    @Test("PaginateDocumentRequest encodes body, pageLayout, typography")
    func paginateRequestEncodes() throws {
        let request = PaginateDocumentRequest(
            body: "# Chapter\n\nProse.",
            pageLayout: DocumentPageLayout(preset: .pocket),
            typography: DocumentTypography.literata.rawValue
        )
        let data = try JSONCoding.makeEncoder().encode(request)
        let object = try JSONSerialization.jsonObject(with: data) as? [String: Any]
        #expect(object?["body"] as? String == "# Chapter\n\nProse.")
        #expect(object?["typography"] as? String == "literata")
        let layout = object?["pageLayout"] as? [String: Any]
        #expect(layout?["preset"] as? String == "pocket")
    }
}
