import Foundation
import Testing
@testable import Hexabatz

struct IncrementalOutlineCacheTests {
    @Test("sync matches full parser")
    func syncMatchesFullParser() throws {
        let markdown = try loadFixture("chapter-note")
        var cache = IncrementalOutlineCache()
        cache.sync(full: markdown)
        #expect(cache.outline == DocumentOutlineParser.parse(markdown))
    }

    @Test("single-line plain edit stays in sync")
    func singleLinePlainEdit() {
        let initial = "# Title\n\nBody text here.\n"
        var cache = IncrementalOutlineCache()
        cache.sync(full: initial)

        let edited = "# Title\n\nBody text updated.\n"
        cache.update(from: edited)
        #expect(cache.outline == DocumentOutlineParser.parse(edited))
    }

    @Test("single-line heading edit stays in sync")
    func singleLineHeadingEdit() {
        let initial = "# Title\n\n## Section\n"
        var cache = IncrementalOutlineCache()
        cache.sync(full: initial)

        let edited = "# Title\n\n## Renamed section\n"
        cache.update(from: edited)
        #expect(cache.outline == DocumentOutlineParser.parse(edited))
    }

    @Test("plain line becoming a heading stays in sync")
    func plainBecomesHeading() {
        let initial = "# Title\n\nPlain line\n"
        var cache = IncrementalOutlineCache()
        cache.sync(full: initial)

        let edited = "# Title\n\n## New section\n"
        cache.update(from: edited)
        #expect(cache.outline == DocumentOutlineParser.parse(edited))
    }

    @Test("chapter title edit stays in sync")
    func chapterTitleEdit() throws {
        let markdown = try loadFixture("chapter-note")
        var cache = IncrementalOutlineCache()
        cache.sync(full: markdown)

        var lines = DocumentOutlineParser.normalizeLines(markdown)
        let chapterIndex = lines.firstIndex {
            $0.contains("section: chapter")
        }!
        lines[chapterIndex] = CanonicalMarkdown.chapterMarker(title: "Updated departure")
        let edited = lines.joined(separator: "\n")

        cache.update(from: edited)
        #expect(cache.outline == DocumentOutlineParser.parse(edited))
        #expect(cache.outline.headings.contains {
            $0.type == .section && $0.title == "Updated departure"
        })
    }

    @Test("newline insertion falls back to full parse")
    func newlineInsertion() {
        let initial = "# Title\nBody"
        var cache = IncrementalOutlineCache()
        cache.sync(full: initial)

        let edited = "# Title\n\nBody"
        cache.update(from: edited)
        #expect(cache.outline == DocumentOutlineParser.parse(edited))
    }

    @Test("sequential single-character edits stay in sync")
    func sequentialCharacterEdits() {
        var markdown = "# Hi\n"
        var cache = IncrementalOutlineCache()
        cache.sync(full: markdown)

        for character in " there" {
            markdown += String(character)
            cache.update(from: markdown)
        }

        #expect(cache.outline == DocumentOutlineParser.parse(markdown))
    }

    @Test("fixture mutations stay in sync with full parser")
    func fixtureMutationParity() throws {
        let fixtures = ["minimal", "headings-lists", "links-quotes", "mixed", "chapter-note"]
        for name in fixtures {
            let markdown = try loadFixture(name)
            var cache = IncrementalOutlineCache()
            cache.sync(full: markdown)

            var lines = DocumentOutlineParser.normalizeLines(markdown)
            guard let editIndex = lines.firstIndex(where: { !$0.isEmpty }) else { continue }
            lines[editIndex] = lines[editIndex] + " (edited)"
            let edited = lines.joined(separator: "\n")

            cache.update(from: edited)
            #expect(
                cache.outline == DocumentOutlineParser.parse(edited),
                "Parity failed for fixture \(name)"
            )
        }
    }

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
