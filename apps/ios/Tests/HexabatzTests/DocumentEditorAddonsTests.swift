import Foundation
import Testing
@testable import Hexabatz

@Suite("DocumentEditorAddons coding")
struct DocumentEditorAddonsTests {
    @Test("Missing editorAddons on Document decodes to math false")
    func documentMissingEditorAddons() throws {
        let json = """
        {
          "id": "doc-1",
          "title": "Draft",
          "path": "documents/doc-1",
          "revision": 1,
          "language": "en",
          "typography": "literata",
          "createdAt": "2026-01-01T00:00:00.000Z",
          "updatedAt": "2026-01-01T00:00:00.000Z"
        }
        """.data(using: .utf8)!

        let document = try JSONCoding.makeDecoder().decode(Document.self, from: json)
        #expect(document.editorAddons == DocumentEditorAddons.default)
    }

    @Test("LocalDocumentMeta without editorAddons decodes to default")
    func metaMissingEditorAddons() throws {
        let json = """
        {
          "id": "doc-1",
          "title": "Draft",
          "revision": 1,
          "updatedAt": "2026-01-01T00:00:00.000Z"
        }
        """.data(using: .utf8)!

        let meta = try JSONCoding.makeDecoder().decode(LocalDocumentMeta.self, from: json)
        #expect(meta.editorAddons == nil)
        #expect(DocumentEditorAddons.resolve(meta.editorAddons) == .default)
    }

    @Test("PatchDocumentRequest encodes editorAddons")
    func patchEncodesEditorAddons() throws {
        let request = PatchDocumentRequest(editorAddons: DocumentEditorAddons(math: true))
        let data = try JSONCoding.makeEncoder().encode(request)
        let object = try JSONSerialization.jsonObject(with: data) as? [String: Any]
        let addons = object?["editorAddons"] as? [String: Any]
        #expect(addons?["math"] as? Bool == true)
    }
}
