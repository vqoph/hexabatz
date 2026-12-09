import Foundation
import Testing
@testable import Hexabatz

@Suite("DocumentPageLayout coding")
struct DocumentPageLayoutTests {
    @Test("Missing pageLayout decodes to pocket default")
    func documentMissingPageLayout() throws {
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
        #expect(document.pageLayout.preset == .pocket)
        #expect(document.pageLayout.widthMm == nil)
    }

    @Test("Document decodes explicit pocket pageLayout")
    func documentDecodesPocketLayout() throws {
        let json = """
        {
          "id": "doc-2",
          "title": "Book",
          "path": "documents/doc-2",
          "revision": 2,
          "pageLayout": { "preset": "pocket" },
          "createdAt": "2026-01-01T00:00:00.000Z",
          "updatedAt": "2026-01-01T00:00:00.000Z"
        }
        """.data(using: .utf8)!

        let document = try JSONCoding.makeDecoder().decode(Document.self, from: json)
        #expect(document.pageLayout.preset == .pocket)
        let geometry = document.pageLayout.resolvedGeometry()
        #expect(geometry.widthMm == 110)
        #expect(geometry.heightMm == 180)
        #expect(geometry.marginLeftMm == 14)
        #expect(geometry.marginRightMm == 14)
        #expect(geometry.marginTopMm == 16)
        #expect(geometry.marginBottomMm == 18)
    }

    @Test("Document decodes custom pageLayout with mm fields")
    func documentDecodesCustomLayout() throws {
        let json = """
        {
          "id": "doc-3",
          "title": "Custom",
          "path": "documents/doc-3",
          "revision": 1,
          "pageLayout": {
            "preset": "custom",
            "widthMm": 148,
            "heightMm": 210,
            "marginTopMm": 20,
            "marginBottomMm": 22,
            "marginLeftMm": 18,
            "marginRightMm": 18
          },
          "createdAt": "2026-01-01T00:00:00.000Z",
          "updatedAt": "2026-01-01T00:00:00.000Z"
        }
        """.data(using: .utf8)!

        let document = try JSONCoding.makeDecoder().decode(Document.self, from: json)
        #expect(document.pageLayout.preset == .custom)
        #expect(document.pageLayout.widthMm == 148)
        let geometry = document.pageLayout.resolvedGeometry()
        #expect(geometry.contentWidthMm == 148 - 18 - 18)
        #expect(geometry.contentHeightMm == 210 - 20 - 22)
    }

    @Test("PatchDocumentRequest encodes pageLayout camelCase")
    func patchRequestEncodesPageLayout() throws {
        let request = PatchDocumentRequest(
            pageLayout: DocumentPageLayout(
                preset: .custom,
                widthMm: 120,
                heightMm: 200,
                marginTopMm: 16,
                marginBottomMm: 16,
                marginLeftMm: 14,
                marginRightMm: 14
            )
        )
        let data = try JSONCoding.makeEncoder().encode(request)
        let object = try JSONSerialization.jsonObject(with: data) as? [String: Any]
        let layout = object?["pageLayout"] as? [String: Any]
        #expect(layout?["preset"] as? String == "custom")
        #expect(layout?["widthMm"] as? Int == 120)
        #expect(layout?["heightMm"] as? Int == 200)

        let roundTrip = try JSONCoding.makeDecoder().decode(PatchDocumentRequest.self, from: data)
        #expect(roundTrip.pageLayout?.preset == .custom)
        #expect(roundTrip.pageLayout?.widthMm == 120)
    }

    @Test("Preset layout omits custom mm fields when encoded")
    func presetEncodingOmitsCustomFields() throws {
        let layout = DocumentPageLayout(preset: .a4, widthMm: 999)
        let data = try JSONCoding.makeEncoder().encode(layout.sanitizedForAPI())
        let object = try JSONSerialization.jsonObject(with: data) as? [String: Any]
        #expect(object?["preset"] as? String == "a4")
        #expect(object?["widthMm"] == nil)
    }

    @Test("resolve clamps out-of-range custom mm values")
    func resolveClampsCustomMm() {
        let layout = DocumentPageLayout(
            preset: .custom,
            widthMm: 50,
            heightMm: 500,
            marginTopMm: 10,
            marginBottomMm: 450,
            marginLeftMm: 100,
            marginRightMm: 100
        )
        let resolved = DocumentPageLayout.resolve(layout)
        #expect(resolved.widthMm == 80)
        #expect(resolved.heightMm == 400)
        #expect(resolved.marginTopMm == 10)
        #expect(resolved.marginBottomMm == 200)
    }

    @Test("resolvePageGeometry uses A4 preset dimensions")
    func a4Geometry() {
        let geometry = DocumentPageLayout(preset: .a4).resolvedGeometry()
        #expect(geometry.widthMm == 210)
        #expect(geometry.heightMm == 297)
        #expect(geometry.marginTopMm == 18)
        #expect(geometry.marginBottomMm == 20)
    }

    @Test("jsonStorageValue round-trips through resolve(json:)")
    func jsonStorageRoundTrip() {
        let layout = DocumentPageLayout(
            preset: .custom,
            widthMm: 130,
            heightMm: 190
        )
        let decoded = DocumentPageLayout.resolve(json: layout.jsonStorageValue)
        #expect(decoded.preset == .custom)
        #expect(decoded.widthMm == 130)
        #expect(decoded.heightMm == 190)
    }

    @Test("resolve preserves and clamps bodySizePt via core")
    func resolveBodySizePt() {
        let layout = DocumentPageLayout(preset: .pocket, bodySizePt: 99)
        let resolved = DocumentPageLayout.resolve(layout)
        #expect(resolved.preset == .pocket)
        #expect(resolved.bodySizePt == 24)
        #expect(resolved.resolvedTypography().bodySizePt == 24)

        let defaultTy = DocumentPageLayout(preset: .a4).resolvedTypography()
        #expect(defaultTy.bodySizePt == 11)
    }

    @Test("Document decodes bodySizePt on pageLayout")
    func documentDecodesBodySizePt() throws {
        let json = """
        {
          "id": "doc-4",
          "title": "Sized",
          "path": "documents/doc-4",
          "revision": 1,
          "pageLayout": { "preset": "a4", "bodySizePt": 12.5 },
          "createdAt": "2026-01-01T00:00:00.000Z",
          "updatedAt": "2026-01-01T00:00:00.000Z"
        }
        """.data(using: .utf8)!

        let document = try JSONCoding.makeDecoder().decode(Document.self, from: json)
        #expect(document.pageLayout.preset == .a4)
        #expect(document.pageLayout.bodySizePt == 12.5)
        #expect(document.pageLayout.resolvedTypography().bodySizePt == 12.5)
    }
}
