import SwiftUI
import UIKit

/// Dual-mode document body: one `MarkdownTextEditor` for both Visual (styled attributes)
/// and Source (plain). Mode switches never remount the text view.
///
/// Docs-like surface: `EditorSurfaceMode` (view/edit). Chrome is an overlay with
/// `contentInset.top` — hide/show never resizes the text-view frame. Chrome bars
/// own hit-testing; the text view does not decline a top exclusion band.
struct DualModeDocumentEditor<NavChrome: View>: View {
    var controller: DocumentEditorController
    var findController: DocumentFindController
    var textColor: UIColor
    var backgroundColor: UIColor
    var accentColor: UIColor
    var typography: DocumentTypography = .default
    var pageLayout: DocumentPageLayout = .default
    var isReadOnly: Bool
    /// When this changes, undo history is cleared (new document / real external reload identity).
    var documentId: String? = nil
    var documentType: String = "publication"
    var editorAddons: DocumentEditorAddons = .default
    var scrollToLine: Int?
    var scrollRequestId: Int
    var onSourceScrollConsumed: (() -> Void)?
    /// Toolbar "Insert note" — creates a sidecar note and cites it at the caret.
    var onInsertNote: (() -> Void)? = nil
    /// Opens the sidecar note panel when a `[N](note:id)` citation is tapped.
    var onNoteLinkTap: ((String) -> Void)? = nil
    @ViewBuilder var navigationChrome: () -> NavChrome

    @State var undoBridge = EditorUndoBridge()
    @State var textViewBox = EditorTextViewBox()
    /// Bumped after toolbar format/insert so `MarkdownTextEditor` re-highlights the whole doc.
    @State var formatEditEpoch = 0
    @State private var selectionLimitAlertPresented = false
    /// Outline ready-path reveal when the text view is not yet attached.
    @State var pendingLocalReveal: NSRange?
    @State private var surfaceMode: EditorSurfaceMode = .view
    /// Nav overlay visibility (View-mode scroll policy; always true in Edit).
    @State private var isNavVisible = true
    /// Measured overlay chrome height (find + nav + optional format).
    /// Seed with the nav-only estimate so the first paint is not under the menu while
    /// geometry is pending — never collapse this to 0 while chrome is still visible.
    @State private var chromeHeight: CGFloat = EditorChromeHeightPolicy.estimatedNavHeight
    @Environment(\.colorScheme) private var colorScheme
    @Environment(SettingsStore.self) var settings

    private var showsFormatToolbar: Bool {
        surfaceMode == .edit
    }

    private var chromeTopInset: CGFloat {
        EditorChromeHeightPolicy.topInset(
            measuredHeight: chromeHeight,
            isNavVisible: isNavVisible
        )
    }

    var body: some View {
        // Overlay (not ZStack sibling): chrome sizes to intrinsic height via fixedSize.
        // Hit targets live on each painted bar — not a container-wide contentShape.
        DualModeEditorSurface(
            controller: controller,
            textColor: textColor,
            backgroundColor: backgroundColor,
            typography: typography,
            pageLayout: pageLayout,
            documentType: documentType,
            isReadOnly: isReadOnly,
            formatEditEpoch: formatEditEpoch,
            onNoteLinkTap: onNoteLinkTap,
            onTextChange: { controller.setMarkdown($0, normalize: false) },
            onEditingBegan: {
                guard !isReadOnly else { return }
                surfaceMode = .edit
                isNavVisible = true
                syncChromeTopInset()
            },
            onEditingEnded: {
                surfaceMode = .view
                isNavVisible = true
                controller.onEditingEnded?()
                syncChromeTopInset()
            },
            onExternalMarkdownApplied: { textView in
                applyPendingWindowFocusIfNeeded(on: textView)
                // Eager remount paints Find, then SwiftUI's epoch pass often replaces /
                // re-highlights the buffer and wipes marks — reinstate without remounting.
                repaintActiveFindHighlightIfNeeded(on: textView)
            },
            onBecomeReady: { textView in
                textViewBox.textView = textView
                wireSelectionHooks(to: textView)
                wireFindController(textView: textView)
                undoBridge.attach(textView)
                syncChromeTopInset()
                if let range = pendingLocalReveal {
                    textView.revealRange(range, pinToTop: true)
                    pendingLocalReveal = nil
                }
            },
            onReadingScrollSignal: { direction, isAtTop in
                applyViewNavVisibility(direction: direction, isAtTop: isAtTop)
            }
        )
        .overlay(alignment: .top) {
            chromeOverlay
        }
        .onChange(of: findController.isOpen) { _, isOpen in
            if isOpen {
                isNavVisible = true
            }
            // Height changes via onGeometryChange — do not zero chromeHeight here or
            // inset/exclusion can stick at 0 while the nav overlay is still visible.
            syncChromeTopInset()
        }
        .onChange(of: surfaceMode) { _, _ in
            syncChromeTopInset()
        }
        .onChange(of: isNavVisible) { _, _ in
            syncChromeTopInset()
        }
        .onChange(of: showsFormatToolbar) { _, _ in
            // Format row appear/disappear — geometry publishes the new height; re-apply
            // inset after the next layout pass in case the text view attached late.
            DispatchQueue.main.async { syncChromeTopInset() }
        }
        .onChange(of: scrollRequestId) { _, _ in
            guard let line = scrollToLine, line >= 1 else { return }
            switch controller.prepareWindowFocus(.globalLine(line), reason: .outline) {
            case .ready(let local):
                applyOutlineReveal(local)
            case .remountPending:
                pendingLocalReveal = nil
                if let textView = textViewBox.textView {
                    applyPendingWindowFocusIfNeeded(on: textView, allowEagerSync: true)
                }
            case nil:
                pendingLocalReveal = nil
            }
            onSourceScrollConsumed?()
        }
        .onChange(of: documentId) { _, _ in
            undoBridge.removeAllActions()
            surfaceMode = .view
            isNavVisible = true
        }
        .onChange(of: controller.selectionLimitedToastToken) { _, _ in
            selectionLimitAlertPresented = true
        }
        .alert(
            "Selection limited",
            isPresented: $selectionLimitAlertPresented
        ) {
            Button("OK", role: .cancel) {}
        } message: {
            Text("Selection is limited to the portion currently displayed.")
        }
        .onDisappear {
            undoBridge.detach()
        }
    }

    @ViewBuilder
    private var chromeOverlay: some View {
        VStack(spacing: 0) {
            if findController.isOpen {
                DocumentFindBar(
                    controller: findController,
                    colors: AppTheme.palette(for: colorScheme),
                    isReadOnly: isReadOnly
                )
            }
            navigationChrome()
            if showsFormatToolbar {
                DualModeFormatChrome(
                    controller: controller,
                    undoBridge: undoBridge,
                    isReadOnly: isReadOnly,
                    documentType: documentType,
                    editorAddons: editorAddons,
                    onInsertNote: onInsertNote
                )
            }
        }
        // Intrinsic height only. Do NOT put contentShape on this container — a Rectangle
        // shaped to a taller-than-painted layout frame swallows taps on the first text
        // lines while the bars themselves stay ~nav/format tall. Each chrome bar owns its
        // own opaque background + contentShape; hits below the bars fall through to the
        // UITextView (which no longer declines a top exclusion band).
        .fixedSize(horizontal: false, vertical: true)
        .onGeometryChange(for: CGFloat.self) { proxy in
            proxy.size.height
        } action: { height in
            applyMeasuredChromeHeight(height)
        }
        .frame(maxWidth: .infinity, alignment: .top)
        .offset(y: isNavVisible ? 0 : -chromeHeight)
        .opacity(isNavVisible ? 1 : 0)
        .allowsHitTesting(isNavVisible)
    }

    private func applyViewNavVisibility(direction: ScrollFabDirection?, isAtTop: Bool) {
        let next = EditorReadingChromeVisibility.isNavVisible(
            mode: surfaceMode,
            isFindOpen: findController.isOpen,
            isAtTop: isAtTop,
            scrollDirection: direction,
            currentlyVisible: isNavVisible
        )
        guard next != isNavVisible else { return }
        withAnimation(.easeInOut(duration: 0.18)) {
            isNavVisible = next
        }
    }

    private func applyMeasuredChromeHeight(_ height: CGFloat) {
        // While typing, ignore save-icon / pulse flicker that would rewrite contentInset
        // and shift contentOffset (looks like a caret jump on every local autosave).
        let isEditing = textViewBox.textView?.isFirstResponder == true
        guard EditorChromeHeightPolicy.shouldAcceptMeasurement(
            height,
            replacing: chromeHeight,
            isEditing: isEditing
        ) else { return }
        chromeHeight = height
        syncChromeTopInset()
    }

    private func syncChromeTopInset() {
        textViewBox.textView?.applyEditorChromeTopInset(chromeTopInset)
    }
}
