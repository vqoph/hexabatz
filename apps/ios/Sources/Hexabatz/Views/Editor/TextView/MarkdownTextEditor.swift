import SwiftUI
import UIKit

/// Markdown source editor (`UITextView`) shared by both dual-mode surfaces.
///
/// `mode == .source`: plain rendering, unchanged from the original source editor — no attribute
/// pass, no per-token styling.
/// `mode == .visual`: same view/text/selection, plus a `MarkdownSyntaxHighlighter` attribute pass
/// (bold/italic/heading/quote/link styling; list prefixes muted-but-visible; other syntax markers
/// always collapsed). Typing reformats the edited paragraph (+ previous); toolbar formats
/// re-highlight synchronously then again via `formatEditEpoch`.
struct MarkdownTextEditor: UIViewRepresentable {
    @Binding var text: String
    var textColor: UIColor
    var backgroundColor: UIColor
    var typography: DocumentTypography = .default
    var pageLayout: DocumentPageLayout = .default
    var documentType: String = "publication"
    var noteCitationStyle: NoteCitationStyle = .default
    var mode: EditorMode = .source
    var scrollToLine: Int?
    var scrollRequestId: Int
    var isEditable: Bool = true
    /// System QuickType / autocorrect. Independent of smart quotes (always off).
    var wordSuggestionsEnabled: Bool = true
    /// Incremented by the format toolbar after an atomic text-view edit; triggers a full
    /// visual re-highlight even when the binding string already matches.
    var formatEditEpoch: Int = 0
    var onTextChange: (String) -> Void
    var onBecomeReady: ((UITextView) -> Void)?
    /// Opens the sidecar note panel when the user taps a `[N](note:id)` citation.
    var onNoteLinkTap: ((String) -> Void)? = nil
    /// Opens the chapter rename prompt when the user taps the chip pencil (visual mode).
    var onChapterRename: ((Int, String) -> Void)? = nil
    /// Reports scroll direction for the jump FAB, or `nil` when suppressed / idle-hidden.
    /// Second value is whether the scroll view is currently at the top edge.
    var onScrollDirectionChange: ((ScrollFabDirection?, Bool) -> Void)?
    /// Reports when the scroll view is pinned at the top content edge (reading chrome).
    var onScrollAtTopEdgeChange: ((Bool) -> Void)? = nil
    /// Fired when the user scrolls near the top/bottom of the mounted buffer (edit-window edge load).
    var onScrollNearEdge: ((EditWindowScrollEdge) -> Void)? = nil
    /// Fired when selection covers the entire mounted buffer (select-all).
    var onSelectAllDetected: ((NSRange, Int) -> Void)? = nil
    /// Full document body for destination paginate (edit-window mode); defaults to text view text.
    var paginationBodyProvider: (() -> String)? = nil
    /// Maps absolute UTF-16 folio positions onto the mounted buffer for divider placement.
    var paginationOffsetMapper: ((Int) -> Int?)? = nil
    /// Fired after a `scrollToLine` / `scrollRequestId` pass is applied (clear pending line).
    var onScrollRequestConsumed: (() -> Void)? = nil
    /// Fired when the document body editor becomes first responder (keyboard up).
    var onEditingBegan: (() -> Void)? = nil
    /// Fired when the document body editor loses focus (keyboard dismissed).
    var onEditingEnded: (() -> Void)? = nil
    /// Fired after an external markdown epoch replaces the UITextView buffer (edit-window remount).
    /// Passes the live text view so callers do not depend on a weak box that may still be nil.
    var onExternalMarkdownApplied: ((UITextView) -> Void)? = nil

    enum EditWindowScrollEdge {
        case top
        case bottom
    }

    /// Returns top/bottom when the scroll view is within the edit-window edge trigger band.
    static func scrollEdgeNearViewport(of scrollView: UIScrollView) -> EditWindowScrollEdge? {
        let inset = scrollView.adjustedContentInset
        let minY = -inset.top
        let maxY = max(
            minY,
            scrollView.contentSize.height - scrollView.bounds.height + inset.bottom
        )
        let trigger = CGFloat(DocumentEditWindowPolicy.edgeTriggerPoints)
        let offsetY = scrollView.contentOffset.y
        if offsetY <= minY + trigger {
            return .top
        }
        if offsetY >= maxY - trigger {
            return .bottom
        }
        return nil
    }

    func makeCoordinator() -> Coordinator {
        Coordinator(self)
    }

    func makeUIView(context: Context) -> UITextView {
        let coordinator = context.coordinator
        let textView = UITextView.makeMarkdownEditor(
            configuration: MarkdownTextEditorConfiguration(
                text: text,
                textColor: textColor,
                backgroundColor: backgroundColor,
                baseFont: baseFont,
                noteCitationStyle: noteCitationStyle,
                mode: mode,
                isEditable: isEditable,
                wordSuggestionsEnabled: wordSuggestionsEnabled
            ),
            accentTintColor: accentTintColor(for:),
            delegate: coordinator,
            chapterChipLayoutDelegate: coordinator.chapterChipLayoutDelegate,
            chapterInteraction: coordinator.chapterInteraction,
            gestureTarget: coordinator,
            tapAction: #selector(Coordinator.handleEditorTap(_:)),
            gestureDelegate: coordinator
        )
        coordinator.syncHandlersFromParent()
        coordinator.editorState.lastAppliedMode = mode
        coordinator.editorState.lastAppliedTypography = typography
        coordinator.editorState.lastAppliedPageLayout = pageLayout
        coordinator.editorState.lastAppliedDocumentType = documentType
        coordinator.editorState.lastAppliedCitationStyle = noteCitationStyle
        coordinator.editorState.lastWordSuggestionsEnabled = wordSuggestionsEnabled
        // Match initial focusToken (0) so a later sticky scrollToLine cannot
        // treat (-1 != 0) as a fresh outline-scroll request.
        coordinator.editorState.lastScrollRequestId = scrollRequestId
        if mode == .visual {
            coordinator.visualHighlighter.highlightWholeDocument(
                in: textView,
                context: coordinator.highlightContext(for: textView)
            )
        }
        coordinator.keyboardInsetHandler.attach(to: textView)
        coordinator.pageFlow.showsFolioChrome = mode == .visual
        coordinator.pageFlow.attach(to: textView)
        coordinator.pageFlow.updateConfiguration(
            pageLayout: pageLayout,
            typography: typography,
            documentType: documentType
        )
        coordinator.pageFlow.paginationBodyProvider = paginationBodyProvider
        coordinator.pageFlow.paginationOffsetMapper = paginationOffsetMapper
        DispatchQueue.main.async {
            coordinator.parent.onBecomeReady?(textView)
            coordinator.pageFlow.noteLayout()
        }
        return textView
    }

    func updateUIView(_ textView: UITextView, context: Context) {
        context.coordinator.parent = self
        // Cheap Bool sync (didSet no-ops when unchanged); hide folio chrome in source.
        context.coordinator.pageFlow.showsFolioChrome = mode == .visual

        guard let changes = MarkdownTextEditorUpdatePass.detectChanges(
            editor: self,
            textView: textView,
            state: context.coordinator.editorState
        ) else {
            // Save-status / toolbar chrome must not run pageFlow or viewport work on the
            // live UITextView — that was causing visible jumps during background autosave.
            return
        }

        context.coordinator.syncHandlersFromParent()
        context.coordinator.pageFlow.paginationBodyProvider = paginationBodyProvider
        context.coordinator.pageFlow.paginationOffsetMapper = paginationOffsetMapper
        context.coordinator.pageFlow.updateConfiguration(
            pageLayout: pageLayout,
            typography: typography,
            documentType: documentType
        )

        let viewportSize = textView.bounds.size
        if viewportSize != context.coordinator.editorState.lastViewportSize {
            context.coordinator.editorState.lastViewportSize = viewportSize
            context.coordinator.pageFlow.noteScroll()
        }

        EditorPerformanceLog.measureSync(
            "updateUIView",
            logLabel: "updateUIView",
            extra: "mode=\(mode.rawValue) textChanged=\(changes.textChanged)",
            minLogMs: 5
        ) {
            MarkdownTextEditorUpdatePass.apply(
                changes,
                to: textView,
                editor: self,
                state: &context.coordinator.editorState,
                highlighter: context.coordinator.visualHighlighter,
                pageFlow: context.coordinator.pageFlow
            )
        }
    }

    final class Coordinator: NSObject, UITextViewDelegate, UIGestureRecognizerDelegate {
        var parent: MarkdownTextEditor
        var editorState = MarkdownTextEditorCoordinatorState()

        let keyboardInsetHandler = EditorKeyboardInsetHandler()
        let scrollReporter = EditorScrollDirectionReporter()
        let noteLinkInteraction = EditorNoteLinkInteraction()
        let chapterInteraction = EditorChapterChipInteraction()
        let visualHighlighter = MarkdownVisualHighlightController()
        let chapterChipLayoutDelegate = ChapterChipLayoutDelegate()
        let pageFlow = PageFlowController()

        private var layoutViewportWorkItem: DispatchWorkItem?

        init(_ parent: MarkdownTextEditor) {
            self.parent = parent
        }

        func syncHandlersFromParent() {
            scrollReporter.onDirectionChange = { [weak self] direction, atTop in
                self?.parent.onScrollDirectionChange?(direction, atTop)
            }
            scrollReporter.onAtTopEdgeChange = { [weak self] atTop in
                self?.parent.onScrollAtTopEdgeChange?(atTop)
            }
            noteLinkInteraction.onNoteLinkTap = { [weak self] noteId in
                self?.parent.onNoteLinkTap?(noteId)
            }
            chapterInteraction.onChapterRename = { [weak self] line, title in
                self?.parent.onChapterRename?(line, title)
            }
        }

        func highlightContext(for textView: UITextView) -> MarkdownVisualHighlightController.Context {
            MarkdownVisualHighlightController.Context(
                baseFont: parent.baseFont,
                typography: parent.typography,
                textColor: parent.textColor,
                noteCitationStyle: parent.noteCitationStyle,
                isEditable: parent.isEditable,
                accentColor: parent.accentTintColor(for: textView.traitCollection)
            )
        }

        func scrollViewDidScroll(_ scrollView: UIScrollView) {
            scrollReporter.scrollViewDidScroll(scrollView)
            pageFlow.noteScroll()
            reportScrollNearEdgeIfNeeded(scrollView)
        }

        func scrollViewDidEndDragging(_ scrollView: UIScrollView, willDecelerate decelerate: Bool) {
            guard !decelerate else { return }
            if let textView = scrollView as? UITextView {
                scheduleLayoutViewportSyncIfNeeded(in: textView)
            }
            reportScrollNearEdgeIfNeeded(scrollView, includeAtRest: true)
        }

        func scrollViewDidEndDecelerating(_ scrollView: UIScrollView) {
            if let textView = scrollView as? UITextView {
                scheduleLayoutViewportSyncIfNeeded(in: textView)
            }
            reportScrollNearEdgeIfNeeded(scrollView, includeAtRest: true)
        }

        /// Re-sync TextKit 2 glyph geometry after scroll so taps resolve correctly
        /// (especially after save + layout changes near chapter chips).
        private func scheduleLayoutViewportSyncIfNeeded(in textView: UITextView) {
            guard parent.mode == .visual else { return }
            layoutViewportWorkItem?.cancel()
            let work = DispatchWorkItem { [weak textView] in
                textView?.syncViewportLayoutForHitTesting()
            }
            layoutViewportWorkItem = work
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.05, execute: work)
        }

        /// Reports when the viewport is within `edgeTriggerPoints` of the mounted buffer edge.
        /// Active scroll gestures always qualify; at-rest checks run after deceleration or programmatic jumps.
        func reportScrollNearEdgeIfNeeded(
            _ scrollView: UIScrollView,
            includeAtRest: Bool = false
        ) {
            guard parent.onScrollNearEdge != nil else { return }
            guard includeAtRest || scrollView.isDragging || scrollView.isDecelerating else { return }
            guard let edge = MarkdownTextEditor.scrollEdgeNearViewport(of: scrollView) else { return }
            parent.onScrollNearEdge?(edge)
        }

        func textView(
            _ textView: UITextView,
            shouldChangeTextIn range: NSRange,
            replacementText text: String
        ) -> Bool {
            if parent.mode == .visual {
                let currentText = textView.text ?? ""
                if ChapterMarkerSelection.isInsideChapterMarker(range, in: currentText) {
                    return false
                }
            }
            guard parent.mode == .visual else { return true }
            let currentText = textView.text ?? ""
            guard let result = MarkdownInputRules.transform(
                text: currentText,
                range: range,
                replacement: text
            ) else { return true }

            MarkdownTextEditor.applyInputRule(result, to: textView)
            let wire = MarkdownTextEditor.wireText(from: textView.text ?? "", mode: parent.mode)
            parent.onTextChange(wire)
            pageFlow.noteTextDidChange()
            visualHighlighter.reformatAroundCaret(in: textView, context: highlightContext(for: textView))
            return false
        }

        func textViewDidChange(_ textView: UITextView) {
            // Hot path: wireText (cheap without note links) → debounced store; PageFlow
            // remap-only while focused; caret-local highlight in Visual. Never highlightWhole.
            EditorPerformanceLog.measureSync(
                "textViewDidChange",
                logLabel: "textViewDidChange",
                charCount: textView.text?.count,
                extra: "mode=\(parent.mode.rawValue)"
            ) {
                let wire = MarkdownTextEditor.wireText(
                    from: textView.text ?? "",
                    mode: parent.mode
                )
                parent.onTextChange(wire)
            }
            pageFlow.noteTextDidChange()
            guard parent.mode == .visual else { return }
            visualHighlighter.reformatAroundCaret(in: textView, context: highlightContext(for: textView))
        }

        private var isAdjustingChapterSelection = false

        func textViewDidChangeSelection(_ textView: UITextView) {
            if !isAdjustingChapterSelection,
               parent.mode == .visual,
               let text = textView.text,
               let adjusted = ChapterMarkerSelection.adjustedSelection(textView.selectedRange, in: text),
               adjusted != textView.selectedRange
            {
                isAdjustingChapterSelection = true
                defer { isAdjustingChapterSelection = false }
                textView.selectedRange = adjusted
                return
            }
            let length = (textView.text as NSString?)?.length ?? 0
            parent.onSelectAllDetected?(textView.selectedRange, length)
            guard parent.mode == .visual else { return }
            // No re-highlight here: markers are always collapsed, so moving the caret changes
            // no attributes. Typing paths re-highlight via `reformatAroundCaret`.
            keyboardInsetHandler.scrollCaretIntoViewIfNeeded()
        }

        func textViewDidBeginEditing(_ textView: UITextView) {
            DocumentSyncEngine.shared.setUploadSuspended(true)
            pageFlow.noteEditingBegan()
            parent.onEditingBegan?()
        }

        func textViewDidEndEditing(_ textView: UITextView) {
            DocumentSyncEngine.shared.setUploadSuspended(false)
            pageFlow.noteEditingEnded()
            // Do not reset keyboard insets here — the find bar may keep the keyboard visible.
            // `EditorKeyboardInsetHandler` clears insets on keyboard hide.
            parent.onEditingEnded?()
            // Apply deferred full highlight (e.g. typography sync landed while focused).
            if parent.mode == .visual {
                visualHighlighter.highlightWholeDocument(
                    in: textView,
                    context: highlightContext(for: textView)
                )
            }
        }

        func textView(
            _ textView: UITextView,
            primaryActionFor textItem: UITextItem,
            defaultAction: UIAction
        ) -> UIAction? {
            noteLinkInteraction.primaryAction(for: textItem, defaultAction: defaultAction)
        }

        func textView(
            _ textView: UITextView,
            menuConfigurationFor textItem: UITextItem,
            defaultMenu: UIMenu
        ) -> UITextItem.MenuConfiguration? {
            noteLinkInteraction.menuConfiguration(for: textItem, defaultMenu: defaultMenu)
        }

        @objc func handleEditorTap(_ recognizer: UITapGestureRecognizer) {
            guard recognizer.state == .ended,
                  let textView = recognizer.view as? UITextView
            else { return }
            let point = recognizer.location(in: textView)
            if let noteId = noteLinkInteraction.noteLinkId(at: point, in: textView, mode: parent.mode) {
                parent.onNoteLinkTap?(noteId)
                return
            }
            chapterInteraction.handleTap(at: point, in: textView, mode: parent.mode)
        }

        func gestureRecognizerShouldBegin(_ gestureRecognizer: UIGestureRecognizer) -> Bool {
            guard let textView = gestureRecognizer.view as? UITextView else { return true }
            if gestureRecognizer === chapterInteraction.tapRecognizer {
                let point = gestureRecognizer.location(in: textView)
                if noteLinkInteraction.noteLinkId(at: point, in: textView, mode: parent.mode) != nil {
                    return true
                }
                return chapterInteraction.consumesTap(
                    at: point,
                    in: textView,
                    mode: parent.mode
                )
            }
            return true
        }
    }
}
