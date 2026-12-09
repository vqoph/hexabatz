import Foundation
import Testing
@testable import Hexabatz

struct ChapterMarkerMarkdownTests {
    private let multiChapter = """
        # Part one

        <!-- section: chapter title="Alpha" -->

        First chapter body.

        <!-- section: chapter title="Beta" -->

        Second chapter body.

        <!-- section: chapter title="Gamma" -->

        Third chapter body.
        """

    // MARK: - Rename (single line)

    @Test("rewriteChapterMarkerTitle updates a marker line")
    func rewriteSingleLine() {
        let line = "<!-- section: chapter title=\"Departure\" -->"
        let updated = ChapterMarkerMarkdown.rewriteChapterMarkerTitle(in: line, title: "Updated departure")
        #expect(updated == "<!-- section: chapter title=\"Updated departure\" -->")
    }

    @Test("rewriteChapterMarkerTitle escapes quotes in title")
    func rewriteEscapesQuotes() {
        let line = "<!-- section: chapter title=\"Old\" -->"
        let updated = ChapterMarkerMarkdown.rewriteChapterMarkerTitle(in: line, title: "Say \"hello\"")
        #expect(updated == "<!-- section: chapter title=\"Say 'hello'\" -->")
    }

    @Test("rewriteChapterMarkerTitle leaves non-marker lines unchanged")
    func rewriteNonMarkerLine() {
        let line = "# Not a chapter"
        #expect(ChapterMarkerMarkdown.rewriteChapterMarkerTitle(in: line, title: "Nope") == line)
    }

    // MARK: - Rename (markdown + line index)

    @Test("rewriteChapterMarkerTitle updates chapter-note fixture at line 5")
    func rewriteChapterNoteFixture() throws {
        let markdown = try loadFixture("chapter-note")
        let updated = ChapterMarkerMarkdown.rewriteChapterMarkerTitle(
            in: markdown,
            lineIndex1Based: 5,
            title: "Updated departure"
        )
        #expect(updated.contains("<!-- section: chapter title=\"Updated departure\" -->"))
        #expect(!updated.contains("title=\"Departure\""))
        let outline = DocumentOutlineParser.parse(updated)
        #expect(outline.headings.contains { $0.type == .section && $0.title == "Updated departure" })
    }

    // MARK: - Move

    @Test("moveChapterMarkerLine moves marker up across blank-line block")
    func moveUp() {
        let updated = ChapterMarkerMarkdown.moveChapterMarkerLine(
            markdown: multiChapter,
            lineIndex1Based: 7,
            direction: .up
        )
        let lines = DocumentOutlineParser.normalizeLines(updated)
        // Beta relocates before the previous block ("First chapter body."), not adjacent blank.
        #expect(lines[4] == "<!-- section: chapter title=\"Beta\" -->")
        #expect(lines[5] == "")
        #expect(lines[6] == "First chapter body.")
        #expect(lines[8] == "Second chapter body.")
        #expect(ChapterMarkerMarkdown.canMoveChapterMarker(
            in: multiChapter,
            atLine: 7,
            direction: .up
        ))
    }

    @Test("moveChapterMarkerLine moves marker down across blank-line block")
    func moveDown() {
        let updated = ChapterMarkerMarkdown.moveChapterMarkerLine(
            markdown: multiChapter,
            lineIndex1Based: 3,
            direction: .down
        )
        let lines = DocumentOutlineParser.normalizeLines(updated)
        // Alpha relocates after the next block ("First chapter body.").
        #expect(lines[2] == "First chapter body.")
        #expect(lines[3] == "")
        #expect(lines[4] == "<!-- section: chapter title=\"Alpha\" -->")
        #expect(lines[6] == "<!-- section: chapter title=\"Beta\" -->")
        #expect(ChapterMarkerMarkdown.canMoveChapterMarker(
            in: multiChapter,
            atLine: 3,
            direction: .down
        ))
    }

    @Test("moveChapterMarkerLine is no-op at top edge")
    func moveUpAtTop() {
        let markdown = "<!-- section: chapter title=\"Only\" -->\n\nBody\n"
        let updated = ChapterMarkerMarkdown.moveChapterMarkerLine(
            markdown: markdown,
            lineIndex1Based: 1,
            direction: .up
        )
        #expect(updated == markdown)
        #expect(!ChapterMarkerMarkdown.canMoveChapterMarker(
            in: markdown,
            atLine: 1,
            direction: .up
        ))
        #expect(ChapterMarkerMarkdown.canMoveChapterMarker(
            in: markdown,
            atLine: 1,
            direction: .down
        ))
    }

    @Test("moveChapterMarkerLine is no-op at bottom edge")
    func moveDownAtBottom() {
        let markdown = "Intro\n\n<!-- section: chapter title=\"Last\" -->\n"
        let updated = ChapterMarkerMarkdown.moveChapterMarkerLine(
            markdown: markdown,
            lineIndex1Based: 3,
            direction: .down
        )
        #expect(updated == markdown)
        #expect(!ChapterMarkerMarkdown.canMoveChapterMarker(
            in: markdown,
            atLine: 3,
            direction: .down
        ))
        #expect(ChapterMarkerMarkdown.canMoveChapterMarker(
            in: markdown,
            atLine: 3,
            direction: .up
        ))
    }

    @Test("moveChapterMarkerLine is no-op for non-marker line")
    func moveNonMarkerLine() {
        let updated = ChapterMarkerMarkdown.moveChapterMarkerLine(
            markdown: multiChapter,
            lineIndex1Based: 1,
            direction: .down
        )
        #expect(updated == multiChapter)
        #expect(!ChapterMarkerMarkdown.canMoveChapterMarker(
            in: multiChapter,
            atLine: 1,
            direction: .down
        ))
    }

    @Test("moveChapterMarkerLine only relocates the marker line, not chapter body")
    func movePreservesChapterBody() throws {
        let markdown = try loadFixture("chapter-note")
        let updated = ChapterMarkerMarkdown.moveChapterMarkerLine(
            markdown: markdown,
            lineIndex1Based: 5,
            direction: .up
        )
        let lines = DocumentOutlineParser.normalizeLines(updated)
        // Marker moves before the previous block; intro/prose stay in place relative to each other.
        #expect(lines[0] == "# Opening")
        #expect(lines[2] == "<!-- section: chapter title=\"Departure\" -->")
        #expect(lines[4] == "Intro text before the chapter break.")
        #expect(lines[6] == "Prose after the chapter marker.")
    }

    @Test("moveChapterMarkerLine steps moves multiple blocks")
    func moveBySteps() throws {
        let markdown = """
        Alpha

        Bravo

        <!-- section: chapter title="Departure" -->
        """
        let updated = ChapterMarkerMarkdown.moveChapterMarkerLine(
            markdown: markdown,
            lineIndex1Based: 5,
            steps: -2
        )
        let lines = DocumentOutlineParser.normalizeLines(updated)
        #expect(lines[0] == "<!-- section: chapter title=\"Departure\" -->")
        #expect(lines.contains("Alpha"))
        #expect(lines.contains("Bravo"))
    }

    // MARK: - Caret / line lookup

    @Test("chapterMarkerLine resolves marker line from caret offset")
    func chapterMarkerLineAtCaret() throws {
        let markdown = try loadFixture("chapter-note")
        let marker = "<!-- section: chapter title=\"Departure\" -->"
        guard let range = markdown.range(of: marker) else {
            Issue.record("fixture missing chapter marker")
            return
        }
        let offset = markdown.distance(from: markdown.startIndex, to: range.lowerBound) + marker.count / 2
        #expect(ChapterMarkerMarkdown.chapterMarkerLine(at: offset, in: markdown) == 5)
        #expect(ChapterMarkerMarkdown.isChapterMarkerAt(utf16Offset: offset, in: markdown))
        #expect(ChapterMarkerMarkdown.chapterTitle(from: marker) == "Departure")
        #expect(ChapterMarkerMarkdown.chapterMarkerLine(at: 0, in: markdown) == nil)
        #expect(!ChapterMarkerMarkdown.isChapterMarkerAt(utf16Offset: 0, in: markdown))
    }

    // MARK: - Helpers

    private func loadFixture(_ name: String) throws -> String {
        guard let url = Bundle.module.url(forResource: name, withExtension: "md", subdirectory: "Fixtures")
            ?? Bundle.module.url(forResource: name, withExtension: "md")
        else {
            throw FixtureError.missing(name)
        }
        return try String(contentsOf: url, encoding: .utf8)
    }

    private enum FixtureError: Error {
        case missing(String)
    }
}
