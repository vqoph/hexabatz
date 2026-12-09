import UIKit

struct MarkdownTextEditorConfiguration {
    var text: String
    var textColor: UIColor
    var backgroundColor: UIColor
    var baseFont: UIFont
    var noteCitationStyle: NoteCitationStyle
    var mode: EditorMode
    var isEditable: Bool
    var wordSuggestionsEnabled: Bool
}

extension UITextView {
    /// Creates a configured markdown editor surface with chapter/note gesture recognizers attached.
    static func makeMarkdownEditor(
        configuration: MarkdownTextEditorConfiguration,
        accentTintColor: (UITraitCollection) -> UIColor,
        delegate: UITextViewDelegate,
        chapterChipLayoutDelegate: ChapterChipLayoutDelegate,
        chapterInteraction: EditorChapterChipInteraction,
        gestureTarget: Any,
        tapAction: Selector,
        gestureDelegate: UIGestureRecognizerDelegate
    ) -> UITextView {
        let textView = MarkdownEditorTextView()
        textView.delegate = delegate
        chapterChipLayoutDelegate.forwarding = textView.textLayoutManager?.delegate
        textView.textLayoutManager?.delegate = chapterChipLayoutDelegate
        chapterInteraction.attachTapGesture(
            to: textView,
            target: gestureTarget,
            tapAction: tapAction,
            delegate: gestureDelegate
        )
        textView.isSelectable = true
        textView.font = configuration.baseFont
        textView.backgroundColor = configuration.backgroundColor
        textView.textColor = configuration.textColor
        textView.tintColor = accentTintColor(textView.traitCollection)
        textView.textContainerInset = UIEdgeInsets(top: 16, left: 12, bottom: 16, right: 12)
        textView.contentInsetAdjustmentBehavior = .never
        textView.keyboardDismissMode = .interactive
        textView.alwaysBounceVertical = true
        textView.autocapitalizationType = .sentences
        textView.smartDashesType = .no
        textView.smartQuotesType = .no
        MarkdownTextEditor.applyWordSuggestions(configuration.wordSuggestionsEnabled, to: textView)
        textView.isEditable = configuration.isEditable
        textView.text = MarkdownTextEditor.displayText(
            from: configuration.text,
            mode: configuration.mode,
            style: configuration.noteCitationStyle
        )
        return textView
    }
}
