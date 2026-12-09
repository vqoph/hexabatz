import Foundation
import Testing
@testable import Hexabatz

@Suite("DocumentNotes")
struct DocumentNotesTests {
    @Test("parseNoteLinks and chapters match shared note-links fixture")
    func parseFixtureLinksAndChapters() throws {
        let markdown = try loadFixture("note-links")
        let links = ParseNoteLinks.parse(markdown)
        #expect(links.count == 2)
        #expect(links[0].noteId == "note-a")
        #expect(links[1].noteId == "note-b")

        let chapters = ParseDocumentChapters.parse(markdown)
        #expect(chapters.count == 1)
        #expect(chapters[0].title == "Departure")
    }

    @Test("noteId(at:) resolves character index inside a citation")
    func noteIdAtCharacterIndex() {
        let markdown = "See [1](note:note-a) and [2](note:note-b)."
        #expect(ParseNoteLinks.noteId(at: 5, in: markdown) == "note-a")
        #expect(ParseNoteLinks.noteId(at: 0, in: markdown) == nil)
    }

    @Test("resolveDocumentNotes scopes cited notes by chapter")
    func resolveFixtureNotes() throws {
        let markdown = try loadFixture("note-links")
        let records = fixtureRecords()
        let resolved = DocumentNotes.resolveDocumentNotes(markdown: markdown, notes: records)

        #expect(resolved.notes.count == 2)

        let citedA = resolved.notes.first { $0.id == "note-a" }
        #expect(citedA?.isLinked == true)
        #expect(citedA?.displayNumber == 1)
        #expect(citedA?.scope.type == .document)

        let citedB = resolved.notes.first { $0.id == "note-b" }
        #expect(citedB?.isLinked == true)
        #expect(citedB?.displayNumber == 1)
        #expect(citedB?.scope.type == .chapter)

        let docGroup = resolved.groups.first { $0.scope.type == .document }
        #expect(docGroup != nil)
        #expect(docGroup?.cited.count == 1)
        #expect(docGroup?.cited[0].id == "note-a")

        let chapterGroup = resolved.groups.first { $0.scope.type == .chapter }
        #expect(chapterGroup?.cited.count == 1)
        #expect(chapterGroup?.cited[0].id == "note-b")
    }

    @Test("renumberNoteLinks restores labels per scope")
    func renumberFixtureLinks() throws {
        let markdown = try loadFixture("note-links")
        let records = fixtureRecords()
        let shuffled = markdown.replacingOccurrences(of: "[1](note:note-a)", with: "[9](note:note-a)")
        let renumbered = DocumentNotes.renumberNoteLinks(markdown: shuffled, notes: records)
        #expect(renumbered.contains("[1](note:note-a)"))
        #expect(renumbered.contains("[1](note:note-b)"))
    }

    @Test("simple document renumbers cited link to 1")
    func simpleDocumentRenumber() {
        let markdown = "See [2](note:note-a) here."
        let records = [
            DocumentNote(
                id: "note-a",
                body: "Simple.",
                createdAt: isoDate("2026-01-01T00:00:00Z"),
                updatedAt: isoDate("2026-01-01T00:00:00Z")
            ),
        ]
        let resolved = DocumentNotes.resolveDocumentNotes(markdown: markdown, notes: records)
        #expect(resolved.notes[0].displayNumber == 1)

        let renumbered = DocumentNotes.renumberNoteLinks(markdown: markdown, notes: records)
        #expect(renumbered.contains("[1](note:note-a)"))
    }

    @Test("scopeForLine maps lines before first chapter to document")
    func scopeForLineBehavior() {
        let chapters = [
            DocumentChapter(line: 5, title: "Departure"),
            DocumentChapter(line: 20, title: "Arrival"),
        ]
        #expect(ScopeForLine.scope(forLine: 1, chapters: chapters).type == .document)
        let mid = ScopeForLine.scope(forLine: 10, chapters: chapters)
        #expect(mid.type == .chapter)
        #expect(mid.chapterTitle == "Departure")
        let late = ScopeForLine.scope(forLine: 25, chapters: chapters)
        #expect(late.type == .chapter)
        #expect(late.chapterTitle == "Arrival")
        #expect(ScopeForLine.scopeKey(.document) == "document")
        #expect(ScopeForLine.scopeKey(mid) == "chapter:5")
    }

    // MARK: - Helpers

    private func fixtureRecords() -> [DocumentNote] {
        [
            DocumentNote(
                id: "note-a",
                body: "First cited note body.",
                createdAt: isoDate("2026-01-01T00:00:00Z"),
                updatedAt: isoDate("2026-01-01T00:00:00Z")
            ),
            DocumentNote(
                id: "note-b",
                body: "Second cited in chapter.",
                createdAt: isoDate("2026-01-02T00:00:00Z"),
                updatedAt: isoDate("2026-01-02T00:00:00Z")
            ),
        ]
    }

    private func isoDate(_ raw: String) -> Date {
        let fractional = ISO8601DateFormatter()
        fractional.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        if let date = fractional.date(from: raw) { return date }
        let plain = ISO8601DateFormatter()
        plain.formatOptions = [.withInternetDateTime]
        guard let date = plain.date(from: raw) else {
            preconditionFailure("invalid ISO date: \(raw)")
        }
        return date
    }

    private func loadFixture(_ name: String) throws -> String {
        guard let url = Bundle.module.url(forResource: name, withExtension: "md", subdirectory: "Fixtures")
            ?? Bundle.module.url(forResource: name, withExtension: "md")
        else {
            struct MissingFixture: Error { var name: String }
            throw MissingFixture(name: name)
        }
        return try String(contentsOf: url, encoding: .utf8)
    }
}
