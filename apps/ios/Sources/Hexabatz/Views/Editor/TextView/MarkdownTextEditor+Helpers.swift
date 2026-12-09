import SwiftUI
import UIKit

extension MarkdownTextEditor {
    /// Canonical wire markdown from the text view buffer (strips visual-only wrappers).
    /// Source is identity. Visual skips the full citation scan when no `note:` links exist.
    static func wireText(from displayText: String, mode: EditorMode) -> String {
        guard mode == .visual else { return displayText }
        // Cheap reject before `findNoteLinks` regex over the whole buffer (hot path).
        guard displayText.contains("](note:") else { return displayText }
        return NoteCitationStyle.normalizeLabels(in: displayText)
    }

    /// Visual buffer from canonical wire markdown.
    static func displayText(
        from wireText: String,
        mode: EditorMode,
        style: NoteCitationStyle
    ) -> String {
        guard mode == .visual else { return wireText }
        return style.applyMobileVisualLabels(to: wireText)
    }

    static func scroll(_ textView: UITextView, toLine line: Int) {
        let nsText = textView.text as NSString
        var location = 0
        var currentLine = 1
        while currentLine < line && location < nsText.length {
            let remaining = NSRange(location: location, length: nsText.length - location)
            let newline = nsText.rangeOfCharacter(from: .newlines, options: [], range: remaining)
            if newline.location == NSNotFound {
                location = nsText.length
                break
            }
            location = newline.location + newline.length
            currentLine += 1
        }
        location = min(location, nsText.length)
        let range = NSRange(location: location, length: 0)
        textView.selectedRange = range
        textView.scrollRangeToVisible(range)
        textView.becomeFirstResponder()
    }

    /// Maps the app setting to `UITextAutocorrectionType` (controls the QuickType bar).
    static func applyWordSuggestions(_ enabled: Bool, to textView: UITextView) {
        textView.autocorrectionType = enabled ? .yes : .no
        if textView.isFirstResponder {
            textView.reloadInputViews()
        }
    }

    /// Applies a keystroke input-rule edit with undo registration (visual mode only).
    static func applyInputRule(
        _ result: (newText: String, newSelectedRange: NSRange),
        to textView: UITextView
    ) {
        let oldText = textView.text ?? ""
        guard oldText != result.newText else {
            textView.selectedRange = MarkdownFormatting.clamped(result.newSelectedRange, in: oldText)
            return
        }
        let oldLength = (oldText as NSString).length
        if oldLength == 0 {
            textView.textStorage.beginEditing()
            textView.textStorage.replaceCharacters(in: NSRange(location: 0, length: 0), with: result.newText)
            textView.textStorage.endEditing()
        } else if let start = textView.position(from: textView.beginningOfDocument, offset: 0),
                  let end = textView.position(from: start, offset: oldLength),
                  let fullRange = textView.textRange(from: start, to: end)
        {
            textView.replace(fullRange, withText: result.newText)
        } else {
            let storage = textView.textStorage
            storage.beginEditing()
            storage.replaceCharacters(in: NSRange(location: 0, length: storage.length), with: result.newText)
            storage.endEditing()
        }
        textView.selectedRange = MarkdownFormatting.clamped(result.newSelectedRange, in: textView.text ?? "")
    }

    /// Replaces contents via `textStorage` instead of `textView.text =`, which clears undo history.
    /// Caller must disable undo registration around this call.
    static func applyTextPreservingUndo(_ text: String, to textView: UITextView) {
        let storage = textView.textStorage
        guard storage.string != text else { return }
        textView.withPreservedContentOffset {
            let fullRange = NSRange(location: 0, length: storage.length)
            storage.beginEditing()
            storage.replaceCharacters(in: fullRange, with: text)
            storage.endEditing()
        }
    }

    func accentTintColor(for traits: UITraitCollection) -> UIColor {
        let scheme: ColorScheme = traits.userInterfaceStyle == .dark ? .dark : .light
        return AppTheme.palette(for: scheme).accentUIColor
    }

    var baseFont: UIFont { typography.uiFont(ofSize: 17) }
}
