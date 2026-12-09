import UIKit
import HexabatzCore

/// Pure policy for the 200 ms debounced path (unit-testable without a live UITextView).
enum PageFlowDebouncedAction: Equatable, Sendable {
    /// No folio work while the user is actively typing.
    case none
    /// Remap last destination breaks onto live Y. No full paginate while focused.
    case remapOnly
    /// Run destination paginate (local core measure + paginate).
    case paginate
}

enum PageFlowUpdateKind: Equatable, Sendable {
    case typing
    case remount
}

enum PageFlowTypingPolicy {
    /// Debounced folio refresh while typing (mobile: slower than web's 160 ms).
    static let focusedTypingDebounceNanoseconds: UInt64 = 800_000_000
    static let unfocusedDebounceNanoseconds: UInt64 = 200_000_000
    /// Minimum gap between folio remaps while focused — avoids overlay flicker during autosave bursts.
    static let minRemapIntervalWhileFocusedNanoseconds: UInt64 = 1_500_000_000

    /// Focused typing → remap only (no idle full paginate); unfocused → paginate
    /// after debounce. Structural remounts always paginate — mapping old breaks
    /// onto a replaced edit-window slice leaves stale folios.
    static func debouncedAction(
        isFirstResponder: Bool,
        kind: PageFlowUpdateKind = .typing
    ) -> PageFlowDebouncedAction {
        if kind == .remount { return .paginate }
        if isFirstResponder { return .none }
        return .paginate
    }

    static func typingDebounceNanoseconds(isFirstResponder: Bool) -> UInt64 {
        isFirstResponder
            ? focusedTypingDebounceNanoseconds
            : unfocusedDebounceNanoseconds
    }

    static func shouldThrottleRemapWhileFocused(
        isFirstResponder: Bool,
        nanosecondsSinceLastRemap: UInt64?
    ) -> Bool {
        guard isFirstResponder else { return false }
        guard let elapsed = nanosecondsSinceLastRemap else { return false }
        return elapsed < minRemapIntervalWhileFocusedNanoseconds
    }

    /// Mid-focus idle full paginate is disabled (750–1423 ms on ~698k chars).
    static let allowsIdleFullPaginateWhileFocused = false

    /// Edit-window remounts replace a large slice; keystrokes change little.
    static func isStructuralDocRemount(
        prevContentSize: Int,
        nextContentSize: Int,
        minDelta: Int = 500
    ) -> Bool {
        abs(nextContentSize - prevContentSize) >= minDelta
    }
}

/// Debounced destination-format pagination + folio divider overlay.
///
/// Live folio breaks come from local hexabatz-core UniFFI: metrics JSON →
/// `ffiMeasureMarkdownPageBoxesJson` → `ffiPaginateJson` (same path as web/API).
/// Requires `Vendor/HexabatzCore.xcframework` and
/// bundled `Resources/Metrics/<id>.json`. No TextKit measure and no live
/// `POST /documents/paginate`. While the text view is first responder, last
/// breaks are remapped only; a real paginate runs on `noteEditingEnded()`,
/// attach, or page-layout / typography config change — not on an idle timer.
/// Divider Y positions are mapped onto the live editor via UTF-16 `pos`.
@MainActor
final class PageFlowController {
    private let overlay = PageFlowDividerOverlay()
    private var debounceWorkItem: DispatchWorkItem?
    private var remapWorkItem: DispatchWorkItem?
    private var paginationGeneration: UInt64 = 0
    private weak var textView: UITextView?
    private var pageLayout: DocumentPageLayout = .default
    private var typography: DocumentTypography = .default
    private var documentType: String = "publication"
    private var lastBreaks: [PaginationBreak] = []
    private var lastContentSize: CGSize = .zero
    private var lastBoundsWidth: CGFloat = 0
    private var lastBoundsHeight: CGFloat = 0
    private var lastMountedTextLength: Int = 0
    private var lastRemapUptime: UInt64?
    private var lastPaginateBodyFingerprint: Int = 0
    private var forceNextPagination = false
    private static var didWarnMissingCore = false

    /// When set (edit-window mode), destination paginate uses the full assembled body.
    var paginationBodyProvider: (() -> String)?
    /// Maps absolute UTF-16 break positions onto the mounted text view buffer.
    var paginationOffsetMapper: ((Int) -> Int?)?

    /// Folio rules + page numbers — visual mode only. Source markdown keeps pagination
    /// state so switching back can remap without a full re-paginate, but hides chrome.
    var showsFolioChrome: Bool = true {
        didSet {
            guard oldValue != showsFolioChrome else { return }
            applyOverlayVisibility()
        }
    }

    /// Short pause before remapping (or paginating when not editing).
    private static let remapDebounceNanoseconds: UInt64 = 50_000_000

    private static func paginationFingerprint(_ markdown: String) -> Int {
        var hasher = Hasher()
        hasher.combine(markdown.utf16.count)
        hasher.combine(markdown.hashValue)
        return hasher.finalize()
    }

    func attach(to textView: UITextView) {
        self.textView = textView
        lastMountedTextLength = (textView.text as NSString?)?.length ?? 0
        overlay.attach(to: textView)
        scheduleUpdate(immediate: true)
    }

    func detach() {
        debounceWorkItem?.cancel()
        debounceWorkItem = nil
        remapWorkItem?.cancel()
        remapWorkItem = nil
        overlay.detach()
        textView = nil
        lastBreaks = []
    }

    func updateConfiguration(
        pageLayout: DocumentPageLayout,
        typography: DocumentTypography,
        documentType: String
    ) {
        let layoutChanged = self.pageLayout != pageLayout
        let typographyChanged = self.typography != typography
        let typeChanged = self.documentType != documentType
        self.pageLayout = pageLayout
        self.typography = typography
        self.documentType = documentType
        if layoutChanged || typographyChanged || typeChanged {
            forceNextPagination = true
            // Paginate on blur (`noteEditingEnded`) — immediate paginate while focused
            // desyncs TextKit 2 caret vs glyphs after save/sync metadata updates.
            guard textView?.isFirstResponder != true else { return }
            scheduleUpdate(immediate: true)
        }
    }

    func noteEditingBegan() {
        overlay.isHidden = true
        remapWorkItem?.cancel()
        remapWorkItem = nil
    }

    /// Keeps overlay hidden in source mode (and while editing); remaps when re-enabled.
    private func applyOverlayVisibility() {
        if !showsFolioChrome {
            overlay.isHidden = true
            return
        }
        guard textView?.isFirstResponder != true else { return }
        remapDividerPositions(showOverlay: true)
    }

    func noteTextDidChange() {
        // Folio Y + paginate run on blur (`noteEditingEnded`) and config changes.
        // Remapping hundreds of breaks on every keystroke shifts layout and looks like
        // the editor is jumping even when the caret stays correct.
        guard textView?.isFirstResponder != true else { return }
        scheduleUpdate(immediate: false)
    }

    /// Keyboard dismissed / editing ended. Call from `textViewDidEndEditing` so
    /// folio breaks refresh once when focus leaves the editor.
    func noteEditingEnded() {
        debounceWorkItem?.cancel()
        debounceWorkItem = nil
        forceNextPagination = true
        performPagination(showOverlay: true)
    }

    func noteScroll() {
        // Offset-only while editing — folio Y is recomputed on blur; remapping during
        // typing near chapter chips leaves rules drawn through live text.
        overlay.syncToScroll()
        guard let textView, !textView.isFirstResponder else { return }
        let size = textView.contentSize
        let bounds = textView.bounds.size
        let heightDelta = abs(size.height - lastContentSize.height)
        let widthChanged = abs(size.width - lastContentSize.width) > 1
            || abs(bounds.width - lastBoundsWidth) > 1
            || abs(bounds.height - lastBoundsHeight) > 1
        // While typing, content grows vertically every keystroke — and autosave /
        // save-status SwiftUI updates call noteScroll() without a user scroll.
        // Folio Y refresh for text edits is owned by noteTextDidChange instead.
        let shouldRemap = widthChanged
            || (!textView.isFirstResponder && heightDelta > 1)
        if heightDelta > 1 || widthChanged {
            lastContentSize = size
            lastBoundsWidth = bounds.width
            lastBoundsHeight = bounds.height
        }
        if shouldRemap {
            scheduleRemap()
        }
    }

    func noteLayout() {
        overlay.syncToScroll()
        // Folio Y while typing is debounced via noteTextDidChange; immediate remap here
        // duplicated work and flashed the overlay on SwiftUI-driven layout passes.
        guard textView?.isFirstResponder != true else { return }
        scheduleRemap()
    }

    private func scheduleRemap() {
        remapWorkItem?.cancel()
        let work = DispatchWorkItem { [weak self] in
            self?.remapWorkItem = nil
            self?.remapDividerPositions()
        }
        remapWorkItem = work
        DispatchQueue.main.asyncAfter(
            deadline: .now() + .nanoseconds(Int(Self.remapDebounceNanoseconds)),
            execute: work
        )
    }

    private func scheduleUpdate(immediate: Bool, forcePaginate: Bool = false) {
        if forcePaginate {
            forceNextPagination = true
        }
        debounceWorkItem?.cancel()
        if immediate {
            performPagination()
            return
        }
        let debounceNs = PageFlowTypingPolicy.typingDebounceNanoseconds(
            isFirstResponder: textView?.isFirstResponder ?? false
        )
        let work = DispatchWorkItem { [weak self] in
            self?.performDebouncedUpdate()
        }
        debounceWorkItem = work
        DispatchQueue.main.asyncAfter(
            deadline: .now() + .nanoseconds(Int(debounceNs)),
            execute: work
        )
    }

    /// After 200 ms quiet: remap last breaks while editing; paginate when unfocused
    /// or after an edit-window-sized buffer replace.
    private func performDebouncedUpdate() {
        guard let textView else {
            overlay.dividers = []
            lastBreaks = []
            return
        }
        overlay.syncToScroll()

        let textLength = (textView.text as NSString?)?.length ?? 0
        let kind: PageFlowUpdateKind = PageFlowTypingPolicy.isStructuralDocRemount(
            prevContentSize: lastMountedTextLength,
            nextContentSize: textLength
        )
            ? .remount
            : .typing
        lastMountedTextLength = textLength

        switch PageFlowTypingPolicy.debouncedAction(
            isFirstResponder: textView.isFirstResponder,
            kind: kind
        ) {
        case .none:
            break
        case .remapOnly:
            let elapsed = lastRemapUptime.map {
                DispatchTime.now().uptimeNanoseconds &- $0
            }
            if PageFlowTypingPolicy.shouldThrottleRemapWhileFocused(
                isFirstResponder: textView.isFirstResponder,
                nanosecondsSinceLastRemap: elapsed
            ) {
                return
            }
            remapDividerPositions()
            // Idle full paginate while focused is off (`allowsIdleFullPaginateWhileFocused`).
        case .paginate:
            performPagination()
        }
    }

    /// Destination paginate via local core measure + paginate. Runs on
    /// `noteEditingEnded` / attach / config change, or when unfocused after debounce.
    private func performPagination(showOverlay: Bool = false) {
        guard let textView else {
            overlay.dividers = []
            lastBreaks = []
            return
        }
        overlay.syncToScroll()

        // Skip pagination for document types that don't support pages view
        if !HexabatzCoreBridge.canDocumentHavePagesView(documentType: documentType) {
            applyBreaks([], to: textView, showOverlay: showOverlay)
            return
        }

        let body = paginationBodyProvider?() ?? textView.text ?? ""
        let fingerprint = Self.paginationFingerprint(body)
        if !forceNextPagination, fingerprint == lastPaginateBodyFingerprint {
            remapDividerPositions(showOverlay: showOverlay)
            return
        }
        forceNextPagination = false

        let layout = pageLayout
        let typo = typography
        paginationGeneration &+= 1
        let generation = paginationGeneration

        EditorPerformanceLog.measureSync(
            "paginateLocal",
            logLabel: "paginateLocal",
            charCount: body.count
        ) {
            guard generation == paginationGeneration else { return }
            guard let result = DestinationCorePagination.paginate(
                markdown: body,
                pageLayout: layout,
                typography: typo
            ) else {
                Self.warnMissingCoreOnce()
                applyBreaks([], to: textView, showOverlay: showOverlay)
                return
            }
            lastPaginateBodyFingerprint = fingerprint
            applyBreaks(result.breaks, to: textView, showOverlay: showOverlay)
        }
    }

    private func buildDividers(
        _ breaks: [PaginationBreak],
        in textView: UITextView
    ) -> [PageFlowDividerOverlay.Divider] {
        let body = textView.text ?? ""
        var dividers: [PageFlowDividerOverlay.Divider] = []
        dividers.reserveCapacity(breaks.count)
        for (index, pageBreak) in breaks.enumerated() {
            let displayPos: Int
            if let mapper = paginationOffsetMapper {
                guard let mapped = mapper(pageBreak.pos) else { continue }
                displayPos = mapped
            } else {
                displayPos = pageBreak.pos
            }
            guard let y = PageFlowGeometry.dividerContentY(forBreakAt: displayPos, in: textView)
            else { continue }
            let placement = PageFlowGeometry.breakPlacement(at: displayPos, in: body)
            // `dividerContentY` already parks rules in the whitespace around chapter chips —
            // do not also set alignAbove (that expected chip-top Y and double-shifted).
            let forceBlock: Bool
            switch placement {
            case .beforeChapter, .afterChapter:
                forceBlock = true
            case .standard:
                forceBlock = false
            }
            let geometry = breakGeometry(
                forUTF16Pos: displayPos,
                in: textView,
                forceBlock: forceBlock
            )
            dividers.append(
                PageFlowDividerOverlay.Divider(
                    contentY: y,
                    folio: index + 1,
                    breakX: geometry.breakX,
                    lineHeight: geometry.lineHeight,
                    isInline: geometry.isInline,
                    alignAbove: false
                )
            )
        }
        return dividers
    }

    private func applyBreaks(
        _ breaks: [PaginationBreak],
        to textView: UITextView,
        showOverlay: Bool = false
    ) {
        lastBreaks = breaks
        if !showsFolioChrome || (textView.isFirstResponder && !showOverlay) {
            overlay.isHidden = true
            return
        }
        overlay.isHidden = false
        let dividers = buildDividers(breaks, in: textView)
        if dividers == overlay.dividers {
            overlay.syncToScroll()
            return
        }
        textView.withPreservedContentOffset {
            overlay.dividers = dividers
            lastContentSize = textView.contentSize
            lastBoundsWidth = textView.bounds.width
            lastBoundsHeight = textView.bounds.height
        }
        lastRemapUptime = DispatchTime.now().uptimeNanoseconds
    }

    /// Remap folio Y from the last destination breaks onto the live text view.
    private func remapDividerPositions(showOverlay: Bool = false) {
        guard showsFolioChrome else {
            overlay.isHidden = true
            return
        }
        guard let textView, showOverlay || !textView.isFirstResponder else { return }
        overlay.syncToScroll()
        applyBreaks(lastBreaks, to: textView, showOverlay: showOverlay)
    }

    private static func warnMissingCoreOnce() {
        guard !didWarnMissingCore else { return }
        didWarnMissingCore = true
        print(
            "PageFlowController: hexabatz-core XCFramework + Metrics JSON required for folio parity — run scripts/build-ios-core.sh and npm run copy:fonts:ios"
        )
    }

    private func breakGeometry(
        forUTF16Pos pos: Int,
        in textView: UITextView,
        forceBlock: Bool = false
    ) -> (breakX: CGFloat, lineHeight: CGFloat, isInline: Bool) {
        let text = textView.text ?? ""
        let ns = text as NSString
        let clamped = min(max(0, pos), ns.length)
        let paragraphRange = ns.length == 0
            ? NSRange(location: 0, length: 0)
            : ns.paragraphRange(for: NSRange(
                location: min(clamped, max(0, ns.length - 1)),
                length: 0
            ))
        let isInline = !forceBlock && clamped > paragraphRange.location

        guard let position = textView.position(from: textView.beginningOfDocument, offset: clamped)
        else {
            return (textView.textContainerInset.left, 18, isInline)
        }
        let rect = textView.caretRect(for: position)
        let breakX = rect.origin.x.isFinite ? rect.minX : textView.textContainerInset.left
        let lineHeight = rect.size.height.isFinite && rect.height > 1 ? rect.height : 18
        return (breakX, lineHeight, isInline)
    }
}
