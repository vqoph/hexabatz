import Foundation

/// CPU-heavy persist snapshot work — must not run on the main actor (large manuscripts).
enum EditorPersistSnapshot {
    struct Prepared: Sendable {
        var snapshot: String
        var notesSnapshot: [DocumentNote]
    }

    static func prepare(raw: String, notes: [DocumentNote]) -> Prepared {
        var snapshot = CanonicalMarkdown.normalize(raw)
        snapshot = NoteCitationStyle.normalizeLabels(in: snapshot)
        let notesSnapshot = notes
        let renumbered = DocumentNotes.renumberNoteLinks(markdown: snapshot, notes: notesSnapshot)
        if renumbered != snapshot {
            snapshot = NoteCitationStyle.normalizeLabels(
                in: CanonicalMarkdown.normalize(renumbered)
            )
        }
        return Prepared(snapshot: snapshot, notesSnapshot: notesSnapshot)
    }
}
