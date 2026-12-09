import SwiftUI

/// Format toolbar chrome that observes undo availability without invalidating the text editor.
struct DualModeFormatChrome: View {
    @Bindable var controller: DocumentEditorController
    var undoBridge: EditorUndoBridge
    var isReadOnly: Bool
    var documentType: String
    var editorAddons: DocumentEditorAddons = .default
    var onInsertNote: (() -> Void)?

    var body: some View {
        EditorFormatToolbar(
            mode: controller.mode,
            isReadOnly: isReadOnly,
            documentType: documentType,
            editorAddons: editorAddons,
            canUndo: undoBridge.canUndo,
            canRedo: undoBridge.canRedo,
            onUndo: { undoBridge.undo() },
            onRedo: { undoBridge.redo() },
            onBold: { controller.toggleBold() },
            onItalic: { controller.toggleItalic() },
            onStrikethrough: { controller.toggleStrikethrough() },
            onSuperscript: { controller.toggleSuperscript() },
            onSubscript: { controller.toggleSubscript() },
            onUnderline: { controller.toggleUnderline() },
            onSmallcaps: { controller.toggleSmallcaps() },
            onInlineMath: { controller.insertInlineMath() },
            onDisplayMath: { controller.insertDisplayMath() },
            onCitation: { controller.insertCitation() },
            onHeading: { controller.setHeading(level: $0) },
            onBulletList: { controller.toggleBulletList() },
            onOrderedList: { controller.toggleOrderedList() },
            onDialogue: { controller.toggleDialogue() },
            onBlockquote: { controller.toggleBlockquote() },
            onLink: { controller.requestLinkPrompt() },
            onChapter: { controller.requestChapterPrompt() },
            onNote: {
                if let onInsertNote {
                    onInsertNote()
                } else {
                    controller.insertNoteLink(id: UUID().uuidString.lowercased(), displayNumber: 1)
                }
            }
        )
    }
}
