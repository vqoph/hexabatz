import Foundation

/// Visual (styled attributes) vs plain markdown source — same `UITextView`, mirrors web mode.
enum EditorMode: String, Equatable, CaseIterable, Identifiable {
    /// Same `UITextView` with `MarkdownSyntaxHighlighter` attributes (WYSIWYM).
    case visual
    /// Plain `UITextView` rendering — no syntax attribute pass.
    case source

    var id: String { rawValue }

    var title: String {
        switch self {
        case .visual: return "Visual"
        case .source: return "Source"
        }
    }
}

/// Markdown-facing editor surface used by `DocumentEditorView` / `DualModeDocumentEditor`.
/// Format commands are no-ops (or disabled in UI) while `mode == .source`.
@MainActor
protocol DocumentEditorApi: AnyObject {
    var mode: EditorMode { get set }

    func setMarkdown(_ markdown: String)
    func getMarkdown() -> String
    func focus()

    func toggleBold()
    func toggleItalic()
    func toggleStrikethrough()
    func toggleSuperscript()
    func toggleSubscript()
    func toggleUnderline()
    func toggleSmallcaps()
    func insertInlineMath()
    func insertDisplayMath()
    func insertCitation()
    func setHeading(level: Int?)
    func toggleBulletList()
    func toggleOrderedList()
    func toggleDialogue()
    func toggleBlockquote()
    func setLink(url: URL?, label: String?)

    func insertChapter(title: String)
    /// Renames a chapter marker by global 1-based line (visual mode, pencil chip).
    func updateChapterTitle(atLine line: Int, title: String)
    /// Inserts `[N](note:id)` after the current selection (keeps selected text).
    func insertNoteLink(id: String, displayNumber: Int)
    /// Flushes debounced source-mode edits so `getMarkdown()` matches the text view.
    func flushPendingEdits()
}
