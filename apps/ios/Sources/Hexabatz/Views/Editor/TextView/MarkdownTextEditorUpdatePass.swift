import UIKit

/// Tracks last-applied editor props for diffing SwiftUI updates against the live `UITextView`.
struct MarkdownTextEditorCoordinatorState {
    var lastScrollRequestId: Int = 0
    var lastAppliedMode: EditorMode?
    var lastAppliedTypography: DocumentTypography?
    var lastAppliedPageLayout: DocumentPageLayout?
    var lastAppliedDocumentType: String?
    var lastAppliedCitationStyle: NoteCitationStyle?
    var lastWordSuggestionsEnabled: Bool?
    var lastFormatEditEpoch: Int = 0
    var lastViewportSize: CGSize = .zero
    /// Last consumed `externalMarkdownEpoch` (reload / conflict / document switch).
    var lastAppliedExternalMarkdownEpoch: UInt = 0
}

@MainActor
enum MarkdownTextEditorUpdatePass {
    /// Last `DocumentEditorController.externalMarkdownEpoch` published by `bindMarkdown`.
    /// Distinguishes a focused live-edit pass (ignore SwiftUI binding text) from reload /
    /// conflict / document-switch, which must still replace `UITextView` contents.
    private static var publishedExternalMarkdownEpoch: UInt = 0

    static func publishExternalMarkdownEpoch(_ epoch: UInt) {
        publishedExternalMarkdownEpoch = epoch
    }

    /// True when any `UITextView` in a key window is first responder (document editor or note panel).
    static func isAnyTextViewFirstResponder() -> Bool {
        let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
        for scene in scenes {
            for window in scene.windows {
                if isTextViewFirstResponder(in: window) {
                    return true
                }
            }
        }
        return false
    }

    private static func isTextViewFirstResponder(in view: UIView) -> Bool {
        if let textView = view as? UITextView, textView.isFirstResponder {
            return true
        }
        return view.subviews.contains { isTextViewFirstResponder(in: $0) }
    }

    struct Changes {
        var typographyChanged: Bool
        var pageLayoutChanged: Bool
        var documentTypeChanged: Bool
        var citationStyleChanged: Bool
        var modeChanged: Bool
        var suggestionsChanged: Bool
        var editableChanged: Bool
        var scrollNeeded: Bool
        var formatNeeded: Bool
        var textChanged: Bool
        var colorsChanged: Bool
        var needsVisualHighlight: Bool
        var needsPlainReset: Bool
        var epochChanged: Bool
    }

    static func detectChanges(
        editor: MarkdownTextEditor,
        textView: UITextView,
        state: MarkdownTextEditorCoordinatorState,
        externalMarkdownEpoch: UInt? = nil
    ) -> Changes? {
        let typographyChanged = state.lastAppliedTypography != editor.typography
        let pageLayoutChanged = state.lastAppliedPageLayout != editor.pageLayout
        let documentTypeChanged = state.lastAppliedDocumentType != editor.documentType
        let citationStyleChanged = state.lastAppliedCitationStyle != editor.noteCitationStyle
        let modeChanged = state.lastAppliedMode != editor.mode
        let suggestionsChanged = state.lastWordSuggestionsEnabled != editor.wordSuggestionsEnabled
        let editableChanged = textView.isEditable != editor.isEditable
        let scrollNeeded = editor.scrollRequestId != state.lastScrollRequestId
            && editor.scrollToLine.map { $0 >= 1 } == true
        let formatNeeded = editor.formatEditEpoch != state.lastFormatEditEpoch
        let displayText = MarkdownTextEditor.displayText(
            from: editor.text,
            mode: editor.mode,
            style: editor.noteCitationStyle
        )
        let epoch = externalMarkdownEpoch ?? publishedExternalMarkdownEpoch
        let epochChanged = epoch != state.lastAppliedExternalMarkdownEpoch
        let bindingDiffers = textView.text != displayText
        // Focused UITextView is SoT: ignore SwiftUI binding text unless bindMarkdown bumped epoch.
        let textChanged = (!textView.isFirstResponder || epochChanged) && bindingDiffers
        let colorsChanged = textView.backgroundColor != editor.backgroundColor
            || (editor.mode == .source && textView.textColor != editor.textColor)

        // Full highlight only on structural/external changes — never while the user is typing
        // (sync metadata / toolbar relayout can change typography props without an epoch bump).
        // `epochChanged` alone still needs a full pass after eager remount sync (find/outline),
        // when the buffer string already matches and `textChanged` is false.
        // Mode switches must highlight even while focused: chrome taps often leave the
        // UITextView first-responder briefly, and blocking the pass looks like a no-op.
        let allowFullVisualPass = !textView.isFirstResponder || epochChanged || modeChanged
        let needsVisualHighlight = editor.mode == .visual
            && allowFullVisualPass
            && (textChanged || epochChanged || modeChanged || typographyChanged || citationStyleChanged || editableChanged)
        let needsPlainReset = editor.mode == .source
            && (modeChanged || typographyChanged || citationStyleChanged || epochChanged)

        let needsWork = textChanged
            || epochChanged
            || needsVisualHighlight
            || needsPlainReset
            || scrollNeeded
            || formatNeeded
            || suggestionsChanged
            || editableChanged
            || colorsChanged
            || typographyChanged
            || pageLayoutChanged
            || documentTypeChanged
            || citationStyleChanged
            || modeChanged

        guard needsWork else { return nil }

        return Changes(
            typographyChanged: typographyChanged,
            pageLayoutChanged: pageLayoutChanged,
            documentTypeChanged: documentTypeChanged,
            citationStyleChanged: citationStyleChanged,
            modeChanged: modeChanged,
            suggestionsChanged: suggestionsChanged,
            editableChanged: editableChanged,
            scrollNeeded: scrollNeeded,
            formatNeeded: formatNeeded,
            textChanged: textChanged,
            colorsChanged: colorsChanged,
            needsVisualHighlight: needsVisualHighlight,
            needsPlainReset: needsPlainReset,
            epochChanged: epochChanged
        )
    }

    static func apply(
        _ changes: Changes,
        to textView: UITextView,
        editor: MarkdownTextEditor,
        state: inout MarkdownTextEditorCoordinatorState,
        highlighter: MarkdownVisualHighlightController,
        pageFlow: PageFlowController,
        externalMarkdownEpoch: UInt? = nil
    ) {
        textView.backgroundColor = editor.backgroundColor
        textView.tintColor = editor.accentTintColor(for: textView.traitCollection)
        textView.isEditable = editor.isEditable
        if changes.suggestionsChanged {
            state.lastWordSuggestionsEnabled = editor.wordSuggestionsEnabled
            MarkdownTextEditor.applyWordSuggestions(editor.wordSuggestionsEnabled, to: textView)
        }
        if editor.mode == .source {
            textView.textColor = editor.textColor
        }

        state.lastAppliedTypography = editor.typography
        state.lastAppliedPageLayout = editor.pageLayout
        state.lastAppliedDocumentType = editor.documentType
        state.lastAppliedCitationStyle = editor.noteCitationStyle
        state.lastAppliedMode = editor.mode
        state.lastAppliedExternalMarkdownEpoch = externalMarkdownEpoch ?? publishedExternalMarkdownEpoch
        if changes.typographyChanged,
           changes.needsVisualHighlight || !textView.isFirstResponder
        {
            textView.font = editor.baseFont
        }

        if changes.textChanged {
            EditorPerformanceLog.info(
                "updateUIView textChanged=true mode=\(editor.mode.rawValue) chars=\(editor.text.count)"
            )
        }

        let highlightContext = MarkdownVisualHighlightController.Context(
            baseFont: editor.baseFont,
            typography: editor.typography,
            textColor: editor.textColor,
            noteCitationStyle: editor.noteCitationStyle,
            isEditable: editor.isEditable,
            accentColor: editor.accentTintColor(for: textView.traitCollection)
        )

        if changes.textChanged || changes.needsVisualHighlight || changes.needsPlainReset {
            let undoManager = textView.undoManager
            let didDisableUndo = undoManager?.isUndoRegistrationEnabled == true
            if didDisableUndo {
                undoManager?.disableUndoRegistration()
            }
            defer {
                if didDisableUndo, undoManager?.isUndoRegistrationEnabled == false {
                    undoManager?.enableUndoRegistration()
                }
            }

            if changes.textChanged {
                let selected = MarkdownFormatting.clamped(
                    textView.selectedRange,
                    in: textView.text ?? ""
                )
                let display = MarkdownTextEditor.displayText(
                    from: editor.text,
                    mode: editor.mode,
                    style: editor.noteCitationStyle
                )
                MarkdownTextEditor.applyTextPreservingUndo(display, to: textView)
                let maxLocation = (display as NSString).length
                let location = min(max(0, selected.location), maxLocation)
                textView.selectedRange = NSRange(location: location, length: 0)
            }

            if changes.needsVisualHighlight {
                highlighter.highlightWholeDocument(in: textView, context: highlightContext)
            } else if changes.needsPlainReset {
                let wire = NoteCitationStyle.normalizeLabels(in: textView.text ?? "")
                if textView.text != wire {
                    MarkdownTextEditor.applyTextPreservingUndo(wire, to: textView)
                }
                highlighter.resetPlainAttributes(
                    in: textView,
                    textColor: editor.textColor,
                    baseFont: editor.baseFont
                )
            } else if changes.citationStyleChanged && editor.mode == .visual {
                let display = MarkdownTextEditor.displayText(
                    from: editor.text,
                    mode: editor.mode,
                    style: editor.noteCitationStyle
                )
                MarkdownTextEditor.applyTextPreservingUndo(display, to: textView)
                highlighter.highlightWholeDocument(in: textView, context: highlightContext)
            }
        }

        if changes.scrollNeeded, let line = editor.scrollToLine, line >= 1 {
            state.lastScrollRequestId = editor.scrollRequestId
            MarkdownTextEditor.scroll(textView, toLine: line)
            editor.onScrollRequestConsumed?()
        }

        if changes.formatNeeded {
            state.lastFormatEditEpoch = editor.formatEditEpoch
            // Capture before the attribute pass: collapsing markers changes glyph metrics and
            // UIKit can shift the caret off the intended content range.
            let desiredSelection = MarkdownFormatting.clamped(
                textView.selectedRange,
                in: textView.text ?? ""
            )
            if editor.mode == .visual {
                highlighter.highlightWholeDocument(in: textView, context: highlightContext)
            }
            textView.selectedRange = desiredSelection
        }

        pageFlow.updateConfiguration(
            pageLayout: editor.pageLayout,
            typography: editor.typography,
            documentType: editor.documentType
        )
        let pageFlowDirty = changes.textChanged
            || changes.epochChanged
            || changes.pageLayoutChanged
            || changes.typographyChanged
            || changes.documentTypeChanged
            || changes.modeChanged
            || changes.formatNeeded
            || changes.needsVisualHighlight
            || changes.needsPlainReset
        if pageFlowDirty, !textView.isFirstResponder {
            // Mode-only swaps change attributes (line metrics), not markdown body — remap
            // folio Y without scheduling another destination paginate (blur already may have).
            let modeOnlyAttributePass = changes.modeChanged
                && !changes.textChanged
                && !changes.epochChanged
                && !changes.pageLayoutChanged
                && !changes.typographyChanged
                && !changes.documentTypeChanged
                && !changes.formatNeeded
            if modeOnlyAttributePass {
                pageFlow.noteLayout()
            } else {
                pageFlow.noteTextDidChange()
                pageFlow.noteLayout()
            }
        }

        // After remount buffer + visual pass are committed — find reveal can paint local ranges.
        if changes.textChanged || changes.epochChanged {
            DocumentFindLog.event(
                "onExternalMarkdownApplied fire textChanged=\(changes.textChanged) epochChanged=\(changes.epochChanged) textLen=\(textView.textStorage.length)"
            )
            editor.onExternalMarkdownApplied?(textView)
        }
    }
}
