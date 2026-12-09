import CoreGraphics
import Testing
@testable import Hexabatz

@Suite("PageFlowDividerOverlay viewport mapping")
struct PageFlowDividerViewportTests {
    @Test("chrome top inset must not be added on top of contentOffset")
    func chromeInsetIsNotDoubleCounted() {
        // Editor chrome uses contentInset.top ≈ 96 with resting offset ≈ -96.
        // Content at Y=200 must appear at viewport 296 — not 200 (which would put
        // folio rules ~chromeHeight too high and into chapter chips).
        let chromeTop: CGFloat = 96
        let contentY: CGFloat = 200
        let contentOffsetY = -chromeTop

        let y = PageFlowDividerOverlay.viewportY(
            contentY: contentY,
            contentOffsetY: contentOffsetY
        )
        #expect(y == contentY - contentOffsetY)
        #expect(y == 296)
        #expect(y != contentY - (contentOffsetY + chromeTop))
    }

    @Test("mid-document scroll maps with contentOffset alone")
    func midDocumentScroll() {
        let y = PageFlowDividerOverlay.viewportY(contentY: 800, contentOffsetY: 500)
        #expect(y == 300)
    }
}
