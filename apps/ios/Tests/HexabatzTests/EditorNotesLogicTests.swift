import Foundation
import Testing
@testable import Hexabatz

@Suite("Editor notes logic")
struct EditorNotesLogicTests {
    @Test("stripNoteLinks removes citations then renumber restores labels")
    func stripAndRenumber() {
        let markdown = "See [1](note:a) and [2](note:b) again [1](note:a)."
        let notes = [
            sampleNote(id: "a", body: "A"),
            sampleNote(id: "b", body: "B"),
        ]

        let stripped = EditorStore.stripNoteLinks(for: "a", from: markdown)
        #expect(!stripped.contains("note:a"))
        #expect(stripped.contains("[2](note:b)"))

        let remaining = notes.filter { $0.id != "a" }
        let renumbered = DocumentNotes.renumberNoteLinks(markdown: stripped, notes: remaining)
        #expect(renumbered.contains("[1](note:b)"))
        #expect(!renumbered.contains("[2](note:b)"))
    }

    @Test("createNote inserts a citation when editorApi missing")
    @MainActor
    func createNoteInsertWithoutApi() async {
        let store = EditorStore()
        let id = "editor-notes-link-\(UUID().uuidString.lowercased())"
        store.documentId = id
        store.content = "Hello "
        store.autosaveDelayNanoseconds = 60_000_000_000

        store.createNote()
        #expect(store.notes.count == 1)
        let noteId = store.notes[0].id
        #expect(store.content.contains("(note:\(noteId))"))
        #expect(store.content.contains("[1](note:\(noteId))"))

        await store.reset()
        try? FileManager.default.removeItem(at: LocalDocumentPaths.documentDirectory(id: id))
    }

    @Test("deleteNote strips links and renumbers")
    @MainActor
    func deleteNoteStripsAndRenumbers() async {
        let store = EditorStore()
        let id = "editor-notes-del-\(UUID().uuidString.lowercased())"
        store.documentId = id
        store.notes = [
            sampleNote(id: "note-a", body: "A"),
            sampleNote(id: "note-b", body: "B"),
        ]
        store.content = "X [1](note:note-a) Y [2](note:note-b) Z"
        store.autosaveDelayNanoseconds = 60_000_000_000

        store.deleteNote(noteId: "note-a")
        #expect(store.notes.map(\.id) == ["note-b"])
        #expect(!store.content.contains("note:note-a"))
        #expect(store.content.contains("[1](note:note-b)"))

        await store.reset()
        try? FileManager.default.removeItem(at: LocalDocumentPaths.documentDirectory(id: id))
    }

    @Test("goToNoteCitation scrolls to first link line and closes panel")
    @MainActor
    func goToCitation() async {
        let store = EditorStore()
        let id = "editor-notes-goto-\(UUID().uuidString.lowercased())"
        store.documentId = id
        store.notes = [sampleNote(id: "note-a", body: "Harbor")]
        store.content = "Intro\n\nSee [1](note:note-a) here."
        store.autosaveDelayNanoseconds = 60_000_000_000
        store.setResolvedNotesActive(true)
        store.openNotePanel(noteId: "note-a")

        let expectedLine = ParseNoteLinks.parse(store.content)
            .first { $0.noteId == "note-a" }?
            .line
        #expect(expectedLine != nil)
        #expect(store.resolvedNotes.notes.first { $0.id == "note-a" }?.linkLines.first == expectedLine)

        #expect(store.goToNoteCitation(noteId: "note-a") == true)
        #expect(store.activeNoteId == nil)
        #expect(store.scrollToLine == expectedLine)
        #expect(store.goToNoteCitation(noteId: "missing") == false)

        await store.reset()
        try? FileManager.default.removeItem(at: LocalDocumentPaths.documentDirectory(id: id))
    }

    // MARK: - Helpers

    private func sampleNote(id: String, body: String) -> DocumentNote {
        DocumentNote(
            id: id,
            body: body,
            createdAt: Date(timeIntervalSince1970: 1_700_000_000),
            updatedAt: Date(timeIntervalSince1970: 1_700_000_000)
        )
    }
}
