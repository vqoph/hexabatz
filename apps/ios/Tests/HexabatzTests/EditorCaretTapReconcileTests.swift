import CoreGraphics
import XCTest
@testable import Hexabatz

final class EditorCaretTapReconcileTests: XCTestCase {
    func testReconcilesSingleFingerCollapsedTap() {
        XCTAssertTrue(
            EditorCaretTapReconcile.shouldReconcile(
                touchCount: 1,
                tapCount: 1,
                movedBeyondTap: false,
                selectionLength: 0
            )
        )
    }

    func testSkipsDragBeyondThreshold() {
        XCTAssertFalse(
            EditorCaretTapReconcile.shouldReconcile(
                touchCount: 1,
                tapCount: 1,
                movedBeyondTap: true,
                selectionLength: 0
            )
        )
    }

    func testSkipsDoubleTap() {
        XCTAssertFalse(
            EditorCaretTapReconcile.shouldReconcile(
                touchCount: 1,
                tapCount: 2,
                movedBeyondTap: false,
                selectionLength: 0
            )
        )
    }

    func testSkipsWhenSelectionIsNotCollapsed() {
        XCTAssertFalse(
            EditorCaretTapReconcile.shouldReconcile(
                touchCount: 1,
                tapCount: 1,
                movedBeyondTap: false,
                selectionLength: 4
            )
        )
    }

    func testDetectsMoveBeyondTapThreshold() {
        let start = CGPoint(x: 10, y: 10)
        XCTAssertFalse(
            EditorCaretTapReconcile.didMoveBeyondTap(from: start, to: CGPoint(x: 12, y: 12))
        )
        XCTAssertTrue(
            EditorCaretTapReconcile.didMoveBeyondTap(from: start, to: CGPoint(x: 10, y: 30))
        )
    }

    func testCollapsedCaretRangeClampsAndLeavesNormalTextAlone() {
        let text = "line one\nline two\n"
        let range = EditorCaretTapReconcile.collapsedCaretRange(
            utf16Offset: 10,
            textLength: (text as NSString).length,
            text: text
        )
        XCTAssertEqual(range, NSRange(location: 10, length: 0))
    }

    func testCollapsedCaretRangeMovesOutOfChapterMarker() {
        let marker = "<!-- section: chapter title=\"Alpha\" -->\n"
        let text = "\(marker)Body paragraph.\n"
        let insideMarker = 8
        XCTAssertTrue(
            ChapterMarkerSelection.isInsideChapterMarker(
                NSRange(location: insideMarker, length: 0),
                in: text
            )
        )
        let range = EditorCaretTapReconcile.collapsedCaretRange(
            utf16Offset: insideMarker,
            textLength: (text as NSString).length,
            text: text
        )
        XCTAssertEqual(
            range.location,
            ChapterMarkerSelection.caretAfterChapterMarker(containing: insideMarker, in: text)
        )
        XCTAssertEqual(range.length, 0)
    }
}
