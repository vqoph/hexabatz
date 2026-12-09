import Foundation
import Testing
@testable import Hexabatz

@Suite("PageFlowGeometry")
struct PageFlowGeometryTests {
    private let chapterMarker = "<!-- section: chapter title=\"Ensuite\" -->"

    @Test("Break at chapter marker is placed before the chapter")
    func beforeChapterPlacement() {
        let markdown = """
        Body before.

        \(chapterMarker)

        Body after.
        """
        let markerPos = (markdown as NSString).range(of: chapterMarker).location
        #expect(PageFlowGeometry.breakPlacement(at: markerPos, in: markdown)
            == .beforeChapter(markerPos: markerPos))
    }

    @Test("Break after chapter skips blank lines to find the marker")
    func afterChapterPlacementSkipsBlankLines() {
        let markdown = """
        \(chapterMarker)

        Body after.
        """
        let bodyPos = (markdown as NSString).range(of: "Body after.").location
        let markerPos = (markdown as NSString).range(of: chapterMarker).location
        #expect(PageFlowGeometry.breakPlacement(at: bodyPos, in: markdown)
            == .afterChapter(markerPos: markerPos))
    }

    @Test("Break in unrelated body text stays standard")
    func standardPlacement() {
        let markdown = """
        First paragraph.

        Second paragraph.
        """
        let secondPos = (markdown as NSString).range(of: "Second").location
        #expect(PageFlowGeometry.breakPlacement(at: secondPos, in: markdown) == .standard)
    }

    @Test("Break after chapter does not match when another paragraph sits between")
    func afterChapterRequiresImmediatePredecessor() {
        let markdown = """
        \(chapterMarker)

        Middle paragraph.

        Later paragraph.
        """
        let laterPos = (markdown as NSString).range(of: "Later").location
        #expect(PageFlowGeometry.breakPlacement(at: laterPos, in: markdown) == .standard)
    }
}
