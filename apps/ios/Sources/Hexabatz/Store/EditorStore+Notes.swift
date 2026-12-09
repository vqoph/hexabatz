import Foundation

extension EditorStore {
    // MARK: - Notes CRUD

    func openNotePanel(noteId: String) {
        activeNoteId = noteId
        // Activate synchronously so `activeNote` / sheet binding see a fresh cache.
        setResolvedNotesActive(true)
        refreshResolvedNotesNow()
    }

    func closeNotePanel() {
        activeNoteId = nil
    }

    /// Scrolls the editor to the first in-document citation for a linked note.
    @discardableResult
    func goToNoteCitation(noteId: String) -> Bool {
        guard let note = DocumentNotes.findResolvedNote(in: resolvedNotes, noteId: noteId),
              let line = note.linkLines.first
        else { return false }
        closeNotePanel()
        requestScroll(toLine: line)
        return true
    }

    /// Creates a sidecar note and inserts `[N](note:id)` at the caret.
    func createNote() {
        guard documentId != nil, !isReadOnly else { return }
        editorApi?.flushPendingEdits()

        let id = UUID().uuidString.lowercased()
        let now = Date()
        let markdown = notesMarkdownSource
        let newNote = DocumentNote(
            id: id,
            body: "",
            createdAt: now,
            updatedAt: now
        )
        // Set notes before mutating body so a mid-flight autosave cannot persist a link without a note.
        let nextNotes = notes + [newNote]
        notes = nextNotes
        activeNoteId = id
        // Activate + refresh before the sheet reads `activeNote` (needed when already active).
        setResolvedNotesActive(true)
        refreshResolvedNotesNow()

        let nextContent: String
        if let api = editorApi {
            api.insertNoteLink(id: id, displayNumber: 1)
            nextContent = DocumentNotes.renumberNoteLinks(markdown: api.getMarkdown(), notes: nextNotes)
        } else {
            nextContent = DocumentNotes.renumberNoteLinks(
                markdown: markdown + CanonicalMarkdown.insertNoteLink(id: id, displayNumber: 1),
                notes: nextNotes
            )
        }
        applyNotesContent(nextContent)
        refreshResolvedNotesNow()

        markDirtyAndScheduleAutosave()
        Task { await persistIfNeeded() }
    }

    func updateNoteBody(noteId: String, body: String) {
        guard documentId != nil, !isReadOnly else { return }
        let now = Date()
        notes = notes.map { note in
            guard note.id == noteId else { return note }
            var updated = note
            updated.body = body
            updated.updatedAt = now
            return updated
        }
        closeNotePanel()
        refreshResolvedNotesNow()
        markDirtyAndScheduleAutosave()
        Task { await persistIfNeeded() }
    }

    func deleteNote(noteId: String) {
        guard documentId != nil, !isReadOnly else { return }
        editorApi?.flushPendingEdits()

        let nextNotes = notes.filter { $0.id != noteId }
        let markdown = notesMarkdownSource
        let stripped = Self.stripNoteLinks(for: noteId, from: markdown)
        let nextContent = DocumentNotes.renumberNoteLinks(markdown: stripped, notes: nextNotes)

        notes = nextNotes
        applyNotesContent(nextContent)
        if activeNoteId == noteId {
            activeNoteId = nil
        }
        refreshResolvedNotesNow()
        markDirtyAndScheduleAutosave()
        Task { await persistIfNeeded() }
    }

    private func applyNotesContent(_ newContent: String) {
        if content != newContent {
            content = newContent
        }
        // Prefer bindMarkdown so we don't re-enter setContent / autosave scheduling.
        if let controller = editorApi as? DocumentEditorController {
            controller.bindMarkdown(newContent)
        } else if let api = editorApi, api.getMarkdown() != newContent {
            api.setMarkdown(newContent)
        }
    }

    /// Removes all `[…](note:id)` citations for `noteId` (used by delete + tests).
    static func stripNoteLinks(for noteId: String, from markdown: String) -> String {
        let escaped = NSRegularExpression.escapedPattern(for: noteId)
        let pattern = "\\[([^\\]]*)\\]\\(note:\(escaped)\\)"
        guard let regex = try? NSRegularExpression(pattern: pattern) else { return markdown }
        let range = NSRange(location: 0, length: (markdown as NSString).length)
        return regex.stringByReplacingMatches(in: markdown, options: [], range: range, withTemplate: "")
    }
}
