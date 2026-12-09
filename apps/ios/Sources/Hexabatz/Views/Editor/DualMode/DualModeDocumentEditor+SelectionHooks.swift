import SwiftUI
import UIKit

extension DualModeDocumentEditor {
    /// Binds format-toolbar selection read/write to the live `UITextView`.
    func wireSelectionHooks(to textView: UITextView) {
        controller.onRequestFocus = {
            textView.becomeFirstResponder()
        }
        controller.onRequestText = {
            textView.text ?? ""
        }
        controller.onRequestSelection = {
            MarkdownFormatting.clamped(textView.selectedRange, in: textView.text ?? "")
        }
        let typography = self.typography
        let textColor = self.textColor
        let accentColor = self.accentColor
        let isEditable = !isReadOnly
        controller.onApplyEdit = { [settings] newText, newRange in
            Self.applyUserEdit(newText, selection: newRange, to: textView)
            // `replace(withText:)` inserts plain attributes. `textViewDidChange` is not
            // reliably called for programmatic edits, and `formatEditEpoch` only highlights
            // on the next SwiftUI pass — so collapse markers synchronously here. Re-apply
            // selection afterwards so the caret sits on post-collapse glyph metrics.
            if controller.mode == .visual {
                Self.rehighlightAfterFormat(
                    textView,
                    typography: typography,
                    textColor: textColor,
                    accentColor: accentColor,
                    noteCitationStyle: settings.noteCitationStyle,
                    isEditable: isEditable
                )
                textView.selectedRange = Self.clampedSelection(newRange, in: textView)
            }
            formatEditEpoch += 1
        }
        controller.onRestoreSelection = { range in
            textView.selectedRange = Self.clampedSelection(range, in: textView)
        }
        controller.onWindowRemount = { [undoBridge] in
            // Window shift invalidates the UITextView undo stack (same class as document switch).
            undoBridge.removeAllActions()
        }
        controller.onRequestVisibleLocalOffset = { [weak textView] in
            guard let textView else { return 0 }
            return textView.visibleUTF16Offset
        }
        controller.onRestoreVisibleLocalOffset = { [weak textView] local in
            guard let textView else { return }
            textView.scrollToUTF16Offset(local)
        }
        controller.onSyncViewportLayout = { [weak textView] in
            textView?.syncViewportLayoutForHitTesting()
        }
    }

    /// User-initiated toolbar edit: replace via `UITextView.replace` (registers undo) and
    /// restore a clamped selection on the *new* text — never against the pre-edit buffer.
    fileprivate static func applyUserEdit(_ newText: String, selection: NSRange, to textView: UITextView) {
        let oldText = textView.text ?? ""
        if oldText != newText {
            let oldLength = (oldText as NSString).length
            if oldLength == 0 {
                textView.textStorage.beginEditing()
                textView.textStorage.replaceCharacters(in: NSRange(location: 0, length: 0), with: newText)
                textView.textStorage.endEditing()
            } else if let start = textView.position(from: textView.beginningOfDocument, offset: 0),
                      let end = textView.position(from: start, offset: oldLength),
                      let fullRange = textView.textRange(from: start, to: end)
            {
                textView.replace(fullRange, withText: newText)
            } else {
                let storage = textView.textStorage
                storage.beginEditing()
                storage.replaceCharacters(in: NSRange(location: 0, length: storage.length), with: newText)
                storage.endEditing()
            }
        }
        textView.selectedRange = clampedSelection(selection, in: textView)
    }

    /// Collapses markdown markers immediately after a toolbar format mutate.
    fileprivate static func rehighlightAfterFormat(
        _ textView: UITextView,
        typography: DocumentTypography,
        textColor: UIColor,
        accentColor: UIColor,
        noteCitationStyle: NoteCitationStyle,
        isEditable: Bool
    ) {
        let length = textView.textStorage.length
        guard length > 0 else { return }
        let baseFont = typography.uiFont(ofSize: 17)
        let theme = MarkdownSyntaxHighlighter.Theme(
            baseFont: baseFont,
            typography: typography,
            textColor: textColor,
            accentColor: accentColor,
            noteCitationStyle: noteCitationStyle,
            chapterControlsEnabled: isEditable
        )
        // Same ordering as `MarkdownVisualHighlightController`: restore offset after
        // attributes, then layout the viewport under a second preserve.
        textView.withPreservedContentOffset {
            MarkdownSyntaxHighlighter.applyHighlighting(
                to: textView.textStorage,
                in: NSRange(location: 0, length: length),
                theme: theme
            )
        }
        textView.withPreservedContentOffset {
            textView.layoutIfNeeded()
            textView.textLayoutManager?.textViewportLayoutController.layoutViewport()
        }
    }

    fileprivate static func clampedSelection(_ range: NSRange, in textView: UITextView) -> NSRange {
        MarkdownFormatting.clamped(range, in: textView.text ?? "")
    }
}
