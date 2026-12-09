import Foundation
import Testing
@testable import Hexabatz

/// Canonical normalize + outline parsing for Agent A fixtures.
/// Tokenizer / highlighter coverage lives in a dedicated suite (tests-docs).
struct EditorMarkdownRoundTripTests {
    @Test("chapter-note.md outline parses section + headings only")
    func chapterNoteOutline() throws {
        let markdown = try loadFixture("chapter-note")
        let outline = DocumentOutlineParser.parse(markdown)
        #expect(outline.headings.contains { $0.type == .section && $0.title == "Departure" })
        #expect(outline.headings.contains { $0.type == .heading && $0.title == "Opening" })
        #expect(outline.headings.contains { $0.type == .heading && $0.title == "Section A" })
    }

    @Test("normalize prefers ** and - lists")
    func normalizeCanonicalForms() {
        let input = "__bold__\n\n* item\n"
        let out = CanonicalMarkdown.normalize(input)
        #expect(out.contains("**bold**"))
        #expect(out.contains("- item"))
        #expect(!out.contains("__bold__"))
    }

    @Test("normalize rewrites --- dialogue prefixes to an em dash")
    func normalizeDialogueAscii() {
        let out = CanonicalMarkdown.normalize("--- Who is there?\n")
        #expect(out.contains("— Who is there?"))
        #expect(!out.contains("--- Who"))
    }

    @Test("code.md fixture loads inline and fence markers")
    func codeFixture() throws {
        let markdown = try loadFixture("code")
        #expect(markdown.contains("call `foo` now"))
        #expect(markdown.contains("```"))
    }

    @Test("chapterMarker and insertNoteLink emit canonical forms")
    func markerHelpers() {
        #expect(CanonicalMarkdown.chapterMarker(title: "Departure") ==
            "<!-- section: chapter title=\"Departure\" -->")
        #expect(CanonicalMarkdown.insertNoteLink(id: "n1", displayNumber: 1) == "[1](note:n1)")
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
