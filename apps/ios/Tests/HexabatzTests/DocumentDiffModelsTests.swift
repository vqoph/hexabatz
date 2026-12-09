import Foundation
import Testing
@testable import Hexabatz

@Suite("Document diff models")
struct DocumentDiffModelsTests {
    @Test("DiffLine array decodes camelCase JSON from core")
    func diffLinesDecode() throws {
        let json = """
        [
          {"kind":"equal","text":"a","leftLine":1,"rightLine":1},
          {"kind":"remove","text":"b","leftLine":2},
          {"kind":"add","text":"x","rightLine":2}
        ]
        """
        let lines = DocumentDiffModels.decodeLines(from: json)
        #expect(lines.count == 3)
        #expect(lines[0].kind == .equal)
        #expect(lines[0].leftLine == 1)
        #expect(lines[1].kind == .remove)
        #expect(lines[1].rightLine == nil)
        #expect(lines[2].kind == .add)
        #expect(lines[2].text == "x")
    }

    @Test("DiffSummary decodes additions and deletions")
    func summaryDecode() throws {
        let summary = DocumentDiffModels.decodeSummary(from: #"{"additions":2,"deletions":1}"#)
        #expect(summary.additions == 2)
        #expect(summary.deletions == 1)
        #expect(!summary.isEmpty)
    }

    @Test("DiffDisplayLine decodes line and collapse rows")
    func displayLinesDecode() throws {
        let json = """
        [
          {"kind":"equal","text":"keep","leftLine":1,"rightLine":1},
          {"kind":"collapse","omittedCount":12},
          {"kind":"add","text":"new","rightLine":14}
        ]
        """
        let rows = DocumentDiffModels.decodeDisplayLines(from: json)
        #expect(rows.count == 3)
        guard case .line(let equal) = rows[0] else {
            Issue.record("expected equal line")
            return
        }
        #expect(equal.kind == .equal)
        guard case .collapse(let collapse) = rows[1] else {
            Issue.record("expected collapse")
            return
        }
        #expect(collapse.omittedCount == 12)
        guard case .line(let add) = rows[2] else {
            Issue.record("expected add line")
            return
        }
        #expect(add.kind == .add)
    }

    @Test("encodeLines round-trips camelCase keys")
    func encodeRoundTrip() throws {
        let lines = [
            DocumentDiffLine(kind: .remove, text: "old", leftLine: 1, rightLine: nil),
            DocumentDiffLine(kind: .add, text: "new", leftLine: nil, rightLine: 1),
        ]
        let json = try #require(DocumentDiffModels.encodeLines(lines))
        #expect(json.contains("leftLine"))
        #expect(json.contains("rightLine"))
        let decoded = DocumentDiffModels.decodeLines(from: json)
        #expect(decoded == lines)
    }
}
