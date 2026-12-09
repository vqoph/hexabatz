import XCTest
@testable import Hexabatz

final class EditorCaretVisibilityTests: XCTestCase {
    func testDoesNotScrollWhenCaretIsFarAboveVisibleRect() {
        // After FAB jump to bottom, caret may still sit near the document start.
        let caret = CGRect(x: 12, y: 40, width: 2, height: 18)
        let visible = CGRect(x: 0, y: 48_000, width: 390, height: 700)
        XCTAssertFalse(
            EditorCaretVisibility.shouldScrollCaretIntoView(caretRect: caret, visibleRect: visible)
        )
    }

    func testDoesNotScrollWhenCaretIsFarBelowVisibleRect() {
        let caret = CGRect(x: 12, y: 90_000, width: 2, height: 18)
        let visible = CGRect(x: 0, y: 0, width: 390, height: 700)
        XCTAssertFalse(
            EditorCaretVisibility.shouldScrollCaretIntoView(caretRect: caret, visibleRect: visible)
        )
    }

    func testDoesNotScrollWhenCaretIsInsideVisibleRect() {
        let caret = CGRect(x: 12, y: 48_200, width: 2, height: 18)
        let visible = CGRect(x: 0, y: 48_000, width: 390, height: 700)
        XCTAssertFalse(
            EditorCaretVisibility.shouldScrollCaretIntoView(caretRect: caret, visibleRect: visible)
        )
    }

    func testDoesNotScrollWhenCaretIsAtTopOfVisibleRect() {
        let visible = CGRect(x: 0, y: 48_000, width: 390, height: 700)
        let atTop = CGRect(x: 12, y: 48_002, width: 2, height: 18)
        XCTAssertFalse(
            EditorCaretVisibility.shouldScrollCaretIntoView(caretRect: atTop, visibleRect: visible)
        )
    }

    func testScrollsWhenCaretIsClippedAtTopEdge() {
        let visible = CGRect(x: 0, y: 100, width: 390, height: 700)
        let clipped = CGRect(x: 12, y: 82, width: 2, height: 24)
        XCTAssertTrue(
            EditorCaretVisibility.shouldScrollCaretIntoView(caretRect: clipped, visibleRect: visible)
        )
    }

    func testScrollsWhenCaretIsWithinOneScreenOfVisibleRect() {
        // Near-edge typing should still bring the caret into view.
        let visible = CGRect(x: 0, y: 48_000, width: 390, height: 700)
        let justAbove = CGRect(x: 12, y: 47_400, width: 2, height: 18)
        XCTAssertTrue(
            EditorCaretVisibility.shouldScrollCaretIntoView(caretRect: justAbove, visibleRect: visible)
        )
    }

    func testScrollsWhenCaretIsClippedAtBottomEdge() {
        let visible = CGRect(x: 0, y: 0, width: 390, height: 700)
        let clipped = CGRect(x: 12, y: 690, width: 2, height: 24)
        XCTAssertTrue(
            EditorCaretVisibility.shouldScrollCaretIntoView(caretRect: clipped, visibleRect: visible)
        )
    }
}
