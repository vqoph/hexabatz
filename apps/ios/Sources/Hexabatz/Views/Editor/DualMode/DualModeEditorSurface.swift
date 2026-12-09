import SwiftUI
import UIKit

/// Text surface that observes editor mode without sharing Observation with the format chrome.
/// Outline / Find / chapter focus uses `prepareWindowFocus` + `revealRange` (not UpdatePass scrollToLine).
struct DualModeEditorSurface: View {
    @Bindable var controller: DocumentEditorController
    var textColor: UIColor
    var backgroundColor: UIColor
    var typography: DocumentTypography
    var pageLayout: DocumentPageLayout
    var documentType: String
    var isReadOnly: Bool
    var formatEditEpoch: Int
    var onNoteLinkTap: ((String) -> Void)? = nil
    var onTextChange: (String) -> Void
    var onEditingBegan: (() -> Void)? = nil
    var onEditingEnded: (() -> Void)? = nil
    var onExternalMarkdownApplied: ((UITextView) -> Void)? = nil
    var onBecomeReady: (UITextView) -> Void
    /// Reading-chrome scroll signals (direction + top edge); FAB still handled locally.
    var onReadingScrollSignal: ((ScrollFabDirection?, Bool) -> Void)? = nil

    @Environment(SettingsStore.self) private var settings
    @State private var scrollFabDirection: ScrollFabDirection?
    @State private var textViewBox = EditorTextViewBox()

    var body: some View {
        // Observe external reloads / window remounts — `markdown` itself is `@ObservationIgnored`.
        let _ = controller.externalMarkdownEpoch
        let edgeLoading = controller.windowEdgeLoading
        MarkdownTextEditor(
            text: markdownBinding,
            textColor: textColor,
            backgroundColor: backgroundColor,
            typography: typography,
            pageLayout: pageLayout,
            documentType: documentType,
            noteCitationStyle: settings.noteCitationStyle,
            mode: controller.mode,
            scrollToLine: nil,
            scrollRequestId: 0,
            isEditable: !isReadOnly,
            wordSuggestionsEnabled: settings.wordSuggestionsEnabled,
            formatEditEpoch: formatEditEpoch,
            onTextChange: onTextChange,
            onBecomeReady: { textView in
                textViewBox.textView = textView
                onBecomeReady(textView)
            },
            onNoteLinkTap: onNoteLinkTap,
            onChapterRename: { line, title in
                controller.requestChapterRename(atLine: line, title: title)
            },
            onScrollDirectionChange: { direction, atTop in
                let wasVisible = scrollFabDirection != nil
                let willVisible = direction != nil
                if wasVisible != willVisible {
                    withAnimation(.easeInOut(duration: 0.18)) {
                        scrollFabDirection = direction
                    }
                } else {
                    scrollFabDirection = direction
                }
                onReadingScrollSignal?(direction, atTop)
            },
            onScrollAtTopEdgeChange: { atTop in
                onReadingScrollSignal?(nil, atTop)
            },
            onScrollNearEdge: { edge in
                let mapped: DocumentEditorController.WindowEdgeLoad =
                    edge == .top ? .top : .bottom
                controller.noteScrollNearEdge(
                    mapped,
                    isFirstResponder: textViewBox.textView?.isFirstResponder ?? false
                )
            },
            onSelectAllDetected: { range, length in
                controller.notePossibleSelectAll(selectedRange: range, textUTF16Length: length)
            },
            paginationBodyProvider: {
                controller.getMarkdown()
            },
            paginationOffsetMapper: { absolute in
                controller.localOffsetForPagination(absoluteUTF16: absolute)
            },
            onEditingBegan: onEditingBegan,
            onEditingEnded: onEditingEnded,
            onExternalMarkdownApplied: { textView in
                onExternalMarkdownApplied?(textView)
            }
        )
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .opacity(isReadOnly ? 0.85 : 1)
        .ignoresSafeArea(edges: .bottom)
        .overlay(alignment: .bottomTrailing) {
            if let direction = scrollFabDirection {
                ScrollDirectionFab(direction: direction) {
                    jump(to: direction)
                }
                .padding(.trailing, Spacing.lg)
                .padding(.bottom, Spacing.lg)
                .transition(.opacity)
            }
        }
        .overlay(alignment: edgeLoading == .top ? .top : .bottom) {
            if let edgeLoading {
                EditWindowEdgeLoader(edge: edgeLoading)
                    .padding(.vertical, Spacing.md)
                    .padding(.horizontal, Spacing.sm)
                    .zIndex(2)
                    .allowsHitTesting(false)
            }
        }
    }

    private var markdownBinding: Binding<String> {
        Binding(
            get: { controller.displayMarkdown },
            set: { controller.setMarkdown($0) }
        )
    }

    private func jump(to direction: ScrollFabDirection) {
        guard let textView = textViewBox.textView else { return }
        let inset = textView.adjustedContentInset
        let targetY: CGFloat
        switch direction {
        case .up:
            targetY = -inset.top
        case .down:
            targetY = max(
                -inset.top,
                textView.contentSize.height - textView.bounds.height + inset.bottom
            )
        }
        textView.setContentOffset(CGPoint(x: 0, y: targetY), animated: false)
        textView.layoutIfNeeded()
        textView.textLayoutManager?.textViewportLayoutController.layoutViewport()
        if let edge = MarkdownTextEditor.scrollEdgeNearViewport(of: textView) {
            let mapped: DocumentEditorController.WindowEdgeLoad =
                edge == .top ? .top : .bottom
            controller.noteScrollNearEdge(mapped, isFirstResponder: textView.isFirstResponder)
        }
        withAnimation(.easeInOut(duration: 0.18)) {
            scrollFabDirection = nil
        }
    }
}

/// Weak holder so SwiftUI state does not retain the live `UITextView`.
final class EditorTextViewBox {
    weak var textView: UITextView?
}
