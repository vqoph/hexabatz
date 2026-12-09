import Foundation
import Testing
@testable import Hexabatz

@Suite("Editor resolved notes cache")
struct EditorResolvedNotesCacheTests {
    @Test("resolvedNotes stays empty until activated")
    @MainActor
    func inactiveUntilActivated() async {
        let store = EditorStore()
        let id = "notes-cache-inactive-\(UUID().uuidString.lowercased())"
        store.documentId = id
        store.notes = [sampleNote(id: "note-a", body: "Harbor")]
        store.content = "See [1](note:note-a)."
        store.autosaveDelayNanoseconds = 60_000_000_000

        #expect(store.resolvedNotes == .empty)

        store.setResolvedNotesActive(true)
        #expect(store.resolvedNotes.notes.count == 1)
        #expect(store.resolvedNotes.notes[0].id == "note-a")
        #expect(store.resolvedNotes.notes[0].displayNumber == 1)

        store.setResolvedNotesActive(false)
        // Deactivate keeps last snapshot; reactivation recomputes.
        #expect(store.resolvedNotes.notes.count == 1)

        await store.reset()
        try? FileManager.default.removeItem(at: LocalDocumentPaths.documentDirectory(id: id))
    }

    @Test("typing schedules debounced refresh while active")
    @MainActor
    func typingDebouncesRefresh() async throws {
        let store = EditorStore()
        let id = "notes-cache-debounce-\(UUID().uuidString.lowercased())"
        store.documentId = id
        store.notes = [sampleNote(id: "note-a", body: "Harbor")]
        store.content = "No citation yet."
        store.autosaveDelayNanoseconds = 60_000_000_000
        store.resolvedNotesDebounceNanoseconds = 40_000_000

        store.setResolvedNotesActive(true)
        #expect(store.resolvedNotes.notes.first?.isLinked != true)

        store.setContent("See [1](note:note-a).")
        // Debounce window: still the pre-edit snapshot.
        #expect(store.resolvedNotes.notes.first?.isLinked != true)

        try await Task.sleep(nanoseconds: 80_000_000)
        #expect(store.resolvedNotes.notes.first?.isLinked == true)
        #expect(store.resolvedNotes.notes.first?.displayNumber == 1)

        await store.reset()
        try? FileManager.default.removeItem(at: LocalDocumentPaths.documentDirectory(id: id))
    }

    @Test("notes mutation refreshes immediately while active")
    @MainActor
    func notesMutationRefreshesImmediately() async {
        let store = EditorStore()
        let id = "notes-cache-immediate-\(UUID().uuidString.lowercased())"
        store.documentId = id
        store.content = "Hello "
        store.autosaveDelayNanoseconds = 60_000_000_000
        store.resolvedNotesDebounceNanoseconds = 60_000_000_000

        store.setResolvedNotesActive(true)
        #expect(store.resolvedNotes.notes.isEmpty)

        store.createNote()
        #expect(store.notes.count == 1)
        let noteId = store.notes[0].id
        #expect(store.resolvedNotes.notes.contains { $0.id == noteId })
        #expect(store.activeNote?.id == noteId)

        store.deleteNote(noteId: noteId)
        #expect(store.resolvedNotes.notes.isEmpty)

        await store.reset()
        try? FileManager.default.removeItem(at: LocalDocumentPaths.documentDirectory(id: id))
    }

    @Test("inactive store ignores typing and notes refresh")
    @MainActor
    func inactiveIgnoresRefresh() async {
        let store = EditorStore()
        let id = "notes-cache-skip-\(UUID().uuidString.lowercased())"
        store.documentId = id
        store.notes = [sampleNote(id: "note-a", body: "Harbor")]
        store.content = "Intro"
        store.autosaveDelayNanoseconds = 60_000_000_000

        store.setContent("See [1](note:note-a).")
        #expect(store.resolvedNotes == .empty)

        store.refreshResolvedNotesNow()
        #expect(store.resolvedNotes == .empty)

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
