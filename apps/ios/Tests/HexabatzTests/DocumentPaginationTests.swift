import Foundation
import Testing
@testable import Hexabatz

@Suite("DocumentPagination")
struct DocumentPaginationTests {
    private let lineHeight: CGFloat = 20
    private let pageHeight: CGFloat = 100

    private func block(
        pos: Int,
        lineCount: Int,
        spacingBeforePx: CGFloat = 0,
        splittable: Bool = true,
        keepWithNext: Bool = false,
        occupyFullPage: Bool = false
    ) -> PaginationBox {
        PaginationBox(
            pos: pos,
            heightPx: CGFloat(lineCount) * lineHeight,
            spacingBeforePx: spacingBeforePx,
            splittable: splittable,
            keepWithNext: keepWithNext,
            occupyFullPage: occupyFullPage
        )
    }

    private func linesOf(pos: Int, lineCount: Int) -> [PaginationLine] {
        (0 ..< lineCount).map { index in
            PaginationLine(
                pos: pos + 1 + index,
                topPx: CGFloat(index) * lineHeight,
                bottomPx: CGFloat(index + 1) * lineHeight
            )
        }
    }

    @Test("Empty document is one page")
    func emptyDocument() {
        let result = DocumentPagination.paginateDocument(boxes: [], contentHeightPx: pageHeight)
        #expect(result.pageCount == 1)
        #expect(result.breaks.isEmpty)
    }

    @Test("Unmeasured page height yields no breaks")
    func unmeasuredHeight() {
        let result = DocumentPagination.paginateDocument(
            boxes: [block(pos: 0, lineCount: 3)],
            contentHeightPx: 0
        )
        #expect(result.breaks.isEmpty)
    }

    @Test("Short block never breaks")
    func shortBlock() {
        let result = DocumentPagination.paginateDocument(
            boxes: [block(pos: 0, lineCount: 3)],
            contentHeightPx: pageHeight,
            linesFor: { _ in linesOf(pos: 0, lineCount: 3) }
        )
        #expect(result.breaks.isEmpty)
        #expect(result.pageCount == 1)
    }

    @Test("Splits a long paragraph across pages")
    func longParagraph() {
        let result = DocumentPagination.paginateDocument(
            boxes: [block(pos: 0, lineCount: 12)],
            contentHeightPx: pageHeight,
            linesFor: { _ in linesOf(pos: 0, lineCount: 12) }
        )
        #expect(result.breaks.count == 2)
        #expect(result.pageCount == 3)
        #expect(result.breaks[0].pos == 6)
        #expect(result.breaks[1].pos == 11)
        #expect(result.breaks[0].trailingSpacePx == 0)
    }

    @Test("Moves a widow line down with a second line")
    func widow() {
        let result = DocumentPagination.paginateDocument(
            boxes: [block(pos: 0, lineCount: 6)],
            contentHeightPx: pageHeight,
            linesFor: { _ in linesOf(pos: 0, lineCount: 6) }
        )
        #expect(result.breaks.count == 1)
        #expect(result.breaks[0].pos == 5)
        #expect(result.breaks[0].trailingSpacePx == lineHeight)
    }

    @Test("Breaks before a block whose first line would be an orphan")
    func orphan() {
        let result = DocumentPagination.paginateDocument(
            boxes: [
                block(pos: 0, lineCount: 4),
                block(pos: 100, lineCount: 4),
            ],
            contentHeightPx: pageHeight,
            linesFor: { index in
                index == 0 ? linesOf(pos: 0, lineCount: 4) : linesOf(pos: 100, lineCount: 4)
            }
        )
        #expect(result.breaks.count == 1)
        #expect(result.breaks[0].pos == 100)
    }

    @Test("Starts an unsplittable atom on a new page when it does not fit")
    func unsplittableAtom() {
        let result = DocumentPagination.paginateDocument(
            boxes: [
                block(pos: 0, lineCount: 3),
                block(pos: 100, lineCount: 4, splittable: false),
            ],
            contentHeightPx: pageHeight,
            linesFor: { _ in linesOf(pos: 0, lineCount: 3) }
        )
        #expect(result.breaks.count == 1)
        #expect(result.breaks[0].pos == 100)
        #expect(result.breaks[0].trailingSpacePx == 2 * lineHeight)
    }

    @Test("Moves a keep-with-next heading that has no room for its text")
    func keepWithNextMoves() {
        let result = DocumentPagination.paginateDocument(
            boxes: [
                block(pos: 0, lineCount: 4),
                block(pos: 100, lineCount: 1, splittable: false, keepWithNext: true),
                block(pos: 200, lineCount: 6),
            ],
            contentHeightPx: pageHeight,
            linesFor: { index in index == 2 ? linesOf(pos: 200, lineCount: 6) : [] }
        )
        #expect(result.breaks.first?.pos == 100)
    }

    @Test("Keeps a heading that still has room for following lines")
    func keepWithNextStays() {
        let result = DocumentPagination.paginateDocument(
            boxes: [
                block(pos: 0, lineCount: 1),
                block(pos: 100, lineCount: 1, splittable: false, keepWithNext: true),
                block(pos: 200, lineCount: 6),
            ],
            contentHeightPx: pageHeight,
            linesFor: { index in index == 2 ? linesOf(pos: 200, lineCount: 6) : [] }
        )
        #expect(result.breaks.first?.pos != 100)
    }

    @Test("Gives a chapter marker its own page")
    func chapterOwnPage() {
        let result = DocumentPagination.paginateDocument(
            boxes: [
                block(pos: 0, lineCount: 2),
                block(pos: 100, lineCount: 1, splittable: false, occupyFullPage: true),
                block(pos: 200, lineCount: 2),
            ],
            contentHeightPx: pageHeight,
            linesFor: { index in index == 2 ? linesOf(pos: 200, lineCount: 2) : [] }
        )
        #expect(result.breaks.contains { $0.pos == 100 })
        #expect(result.breaks.contains { $0.pos == 200 })
        #expect(result.pageCount == 3)
    }

    @Test("Does not insert a blank first page for a leading chapter")
    func leadingChapter() {
        let result = DocumentPagination.paginateDocument(
            boxes: [
                block(pos: 0, lineCount: 1, splittable: false, occupyFullPage: true),
                block(pos: 100, lineCount: 2),
            ],
            contentHeightPx: pageHeight,
            linesFor: { index in index == 1 ? linesOf(pos: 100, lineCount: 2) : [] }
        )
        #expect(!result.breaks.contains { $0.pos == 0 })
        #expect(result.breaks.contains { $0.pos == 100 })
        #expect(result.pageCount == 2)
    }

    @Test("Keeps breaks strictly increasing")
    func strictlyIncreasing() {
        let result = DocumentPagination.paginateDocument(
            boxes: [block(pos: 0, lineCount: 200)],
            contentHeightPx: pageHeight,
            linesFor: { _ in linesOf(pos: 0, lineCount: 200) }
        )
        let increasing = result.breaks.enumerated().allSatisfy { index, item in
            index == 0 || item.pos > result.breaks[index - 1].pos
        }
        #expect(increasing)
        #expect(result.pageCount == result.breaks.count + 1)
    }
}

@Suite("DocumentPagePreviewMetrics")
struct DocumentPagePreviewMetricsTests {
    @Test("Pocket content height uses destination preview scale (~18px body)")
    func pocketContentHeight() {
        let layout = DocumentPageLayout(preset: .pocket)
        let height = layout.contentHeightPoints()
        #expect(height > 0)
        // Pocket content 146mm × CSS_PX_PER_MM × (18 / 12) ≈ 828
        #expect(height > 700)
        #expect(height < 950)
    }

    @Test("A4 content height is taller than pocket")
    func a4TallerThanPocket() {
        let pocket = DocumentPageLayout(preset: .pocket).contentHeightPoints()
        let a4 = DocumentPageLayout(preset: .a4).contentHeightPoints()
        #expect(a4 > pocket)
    }

    @Test("Preview content width matches destination format not phone width")
    func contentWidthIsDestination() {
        let pocket = DocumentPageLayout(preset: .pocket).previewGeometry()
        let a4 = DocumentPageLayout(preset: .a4).previewGeometry()
        #expect(pocket.contentWidthPx < a4.contentWidthPx)
        #expect(pocket.bodySizePx == 18 || abs(pocket.bodySizePx - 18) < 0.05)
    }
}
