import Foundation
import Testing
@testable import Hexabatz

@Suite("ChapterMarkerSelection")
struct ChapterMarkerSelectionTests {
    private let marker = "<!-- section: chapter title=\"Departure\" -->\n"

    @Test("Rejects edits inside a chapter marker line")
    func rejectsEditsInsideMarker() {
        let markdown = "Intro\n\(marker)Body"
        let markerStart = (markdown as NSString).range(of: marker.trimmingCharacters(in: .newlines)).location
        #expect(
            ChapterMarkerSelection.isInsideChapterMarker(
                NSRange(location: markerStart + 5, length: 0),
                in: markdown
            )
        )
    }

    @Test("Moves caret after the marker when selection lands on it")
    func movesCaretAfterMarker() {
        let markdown = "Intro\n\(marker)Body"
        let markerStart = (markdown as NSString).range(of: marker.trimmingCharacters(in: .newlines)).location
        let adjusted = ChapterMarkerSelection.adjustedSelection(
            NSRange(location: markerStart, length: 0),
            in: markdown
        )
        #expect(adjusted?.location == ChapterMarkerSelection.caretAfterChapterMarker(
            containing: markerStart,
            in: markdown
        ))
    }

    @Test("Leaves normal body selections unchanged")
    func leavesBodySelection() {
        let markdown = "Intro\n\(marker)Body"
        #expect(ChapterMarkerSelection.adjustedSelection(NSRange(location: 2, length: 0), in: markdown) == nil)
    }

    @Test("Places caret at EOF when the marker is the last line")
    func eofAfterLastLineMarker() {
        let markdown = "Intro\n\(marker.trimmingCharacters(in: .newlines))"
        let markerStart = (markdown as NSString).range(of: marker.trimmingCharacters(in: .newlines)).location
        let adjusted = ChapterMarkerSelection.adjustedSelection(
            NSRange(location: markerStart, length: 0),
            in: markdown
        )
        #expect(adjusted?.location == (markdown as NSString).length)
    }

    @Test("Steps through consecutive markers to EOF")
    func consecutiveMarkers() {
        let marker2 = "<!-- section: chapter title=\"Arrival\" -->\n"
        let markdown = "\(marker)\(marker2)"
        let ns = markdown as NSString
        let firstStart = ns.range(of: marker.trimmingCharacters(in: .newlines)).location
        let secondStart = ns.range(of: marker2.trimmingCharacters(in: .newlines)).location

        let firstAdjusted = ChapterMarkerSelection.adjustedSelection(
            NSRange(location: firstStart, length: 0),
            in: markdown
        )
        #expect(firstAdjusted?.location == secondStart)

        let secondAdjusted = ChapterMarkerSelection.adjustedSelection(
            NSRange(location: secondStart, length: 0),
            in: markdown
        )
        #expect(secondAdjusted?.location == ns.length)
    }
}
