import Foundation
import Observation

/// Bridges `EditorStore` markdown + dual-mode surface (`DocumentEditorApi`).
///
/// For documents above the edit-window threshold, the live `UITextView` mounts a
/// 3-slot sliding window (`prev|current|next`); `markdown` / store / PUT stay full-document.
@Observable
@MainActor
final class DocumentEditorController: DocumentEditorApi {
    /// Default to Visual: same `UITextView` as Source, with syntax highlighting attributes.
    var mode: EditorMode = .visual {
        didSet {
            guard mode != oldValue else { return }
            flushDebouncedStorePropagation()
            onModeChange?(mode)
        }
    }

    /// Canonical storage markdown (HTML comment markers) — always the **full** document.
    /// Ignored by Observation so keystrokes do not invalidate SwiftUI
    /// bodies that only hold a reference to this controller (UITextView is live SoT).
    @ObservationIgnored
    var markdown: String = ""

    // MARK: Edit window state (orchestration in DocumentEditorController+EditWindow.swift)

    /// Sliding window when `markdown` exceeds the activation threshold; `nil` = full-doc mode.
    @ObservationIgnored
    var editWindow: DocumentEditWindow?

    /// Bumped only by `bindMarkdown` / window remount (external reload / shift). Observed so the
    /// text surface can push new contents into `UITextView` without tracking every keystroke.
    var externalMarkdownEpoch: UInt = 0

    /// Edge-load UI: which edge is currently mounting a neighboring slot.
    var windowEdgeLoading: WindowEdgeLoad?

    /// One-shot toast after select-all / “whole document” selection on a windowed buffer.
    var selectionLimitedToastToken: UInt = 0

    /// Outline / Find / chapter focus waiting for an edit-window remount to land in the UITextView.
    @ObservationIgnored
    var pendingWindowFocus: PendingWindowFocus?

    /// Why `prepareWindowFocus` was invoked — drives post-apply behavior and debug logs.
    enum WindowFocusReason: String, Equatable, Sendable {
        case find
        case outline
        case chapter
    }

    /// Target for a unified window focus / remount.
    enum WindowFocusTarget: Equatable, Sendable {
        case globalLine(Int)
        case absoluteUTF16(location: Int, length: Int = 0)
    }

    /// Deferred until `onExternalMarkdownApplied` after an edit-window remount.
    struct PendingWindowFocus {
        let epoch: UInt
        let localHint: NSRange
        let reason: WindowFocusReason
        /// Find-only: active match index for remount-refind paint after apply.
        let findActiveIndex: Int?
        let absoluteLocation: Int
        let absoluteLength: Int
    }

    /// Result of preparing outline / Find / chapter focus against the (possibly remounted) window.
    enum WindowFocusPreparation: Equatable {
        /// Target already lies in the mounted buffer — apply on the current UITextView.
        case ready(local: NSRange)
        /// Edit window remounted; wait until `externalMarkdownEpoch` is consumed, then apply.
        case remountPending(epoch: UInt, localHint: NSRange)
    }

    var onMarkdownChange: ((String) -> Void)?
    /// Fired on every edit while store propagation is debounced (autosave scheduling).
    var onEditorActivity: (() -> Void)?
    /// Optional mode observer (e.g. analytics / chrome). Fired from `mode` didSet.
    var onModeChange: ((EditorMode) -> Void)?
    var onRequestFocus: (() -> Void)?
    var onRequestLinkPrompt: (() -> Void)?
    var onRequestChapterPrompt: (() -> Void)?
    var onRequestChapterRenamePrompt: ((Int, String) -> Void)?
    /// Supplies the live selection (`NSRange`) from the active `UITextView`.
    var onRequestSelection: (() -> NSRange)?
    /// Live document text from the active `UITextView` (source of truth for format math).
    var onRequestText: (() -> String)?
    /// Applies a toolbar edit atomically to the live text view (text + selection), with undo.
    var onApplyEdit: ((String, NSRange) -> Void)?
    /// Restores the caret/selection on the active `UITextView` after a format mutation.
    /// Prefer `onApplyEdit` when available — this is a fallback for selection-only restore.
    var onRestoreSelection: ((NSRange) -> Void)?
    /// Clears the text-view undo stack after a window remount (same class of reset as document switch).
    var onWindowRemount: (() -> Void)?
    /// Fired when the live document `UITextView` ends editing (blur).
    var onEditingEnded: (() -> Void)?

    /// Debounce delay before propagating typing to `EditorStore` (~400ms, Visual and Source).
    var storePropagationDelayNanoseconds: UInt64 = 400_000_000

    private var storePropagationTask: Task<Void, Never>?
    /// Monotonic-ish activity clock for shift gating (nanoseconds since boot via DispatchTime).
    var lastEditDispatchUptimeNanoseconds: UInt64?
    var pendingEdgeShiftTask: Task<Void, Never>?
    var edgeShiftTask: Task<Void, Never>?
    var lastSelectionLimitNoticeUptime: UInt64?

    enum FormatCommand {
        case bold
        case italic
        case strikethrough
        case superscript
        case `subscript`
        case underline
        case smallcaps
        case heading(Int?)
        case bulletList
        case orderedList
        case dialogue
        case blockquote
    }

    /// Protocol entry point — line-ending normalize only (source-safe).
    func setMarkdown(_ markdown: String) {
        setMarkdown(markdown, normalize: false)
    }

    /// Optional full `CanonicalMarkdown.normalize` (e.g. after visual-path import cleanup).
    /// When the edit window is active, `markdown` is the **local** mounted buffer from the text view.
    func setMarkdown(_ markdown: String, normalize: Bool) {
        let value = normalize
            ? CanonicalMarkdown.normalize(markdown)
            : Self.normalizeLineEndings(markdown)

        if applyMountedBufferEdit(value) { return }

        guard self.markdown != value else { return }
        if EditWindowPersistPolicy.shouldRejectAssembledBodyShrink(
            previousFull: self.markdown,
            nextFull: value
        ) {
            EditorPerformanceLog.info(
                "setMarkdown rejected shrink prev=\(self.markdown.count) next=\(value.count)"
            )
            return
        }
        noteEditorActivity()
        self.markdown = value
        activateEditWindowIfNeeded(for: value)
        propagateMarkdownToStore()
    }

    /// Apply a full-document body (find/replace after progressive full scan).
    /// Unlike `setMarkdown`, this never treats `value` as a mounted-local splice.
    func setFullDocumentMarkdown(_ markdown: String) {
        let value = Self.normalizeLineEndings(markdown)
        noteEditorActivity()
        if var window = editWindow {
            let preferred = window.mountedAbsoluteRange.location
            window.replaceFullContent(value, preferredAbsoluteOffset: preferred)
            editWindow = window
            self.markdown = window.fullContent
            pendingWindowFocus = nil
            bumpExternalEpoch()
            onWindowRemount?()
            propagateMarkdownToStore()
            return
        }
        guard self.markdown != value else { return }
        if EditWindowPersistPolicy.shouldRejectAssembledBodyShrink(
            previousFull: self.markdown,
            nextFull: value
        ) {
            EditorPerformanceLog.info(
                "setFullDocumentMarkdown rejected shrink prev=\(self.markdown.count) next=\(value.count)"
            )
            return
        }
        self.markdown = value
        activateEditWindowIfNeeded(for: value)
        propagateMarkdownToStore()
    }

    /// Live `UITextView` layout sync after persist (TextKit 2 hit-testing).
    var onSyncViewportLayout: (() -> Void)?

    func syncViewportLayoutForHitTesting() {
        onSyncViewportLayout?()
    }

    /// Immediately pushes pending edits to the store (mode switch / save / toolbar).
    func flushDebouncedStorePropagation() {
        storePropagationTask?.cancel()
        storePropagationTask = nil
        onMarkdownChange?(markdown)
    }

    /// Cancels debounced store propagation without clearing edit-window edge state.
    func cancelPendingStorePropagation() {
        storePropagationTask?.cancel()
        storePropagationTask = nil
    }

    /// Drops a pending debounced propagation without touching the store (view teardown).
    func cancelDebouncedStorePropagation() {
        cancelPendingStorePropagation()
        clearEdgeLoading()
    }

    func propagateMarkdownToStore() {
        onEditorActivity?()
        storePropagationTask?.cancel()
        let delay = storePropagationDelayNanoseconds
        storePropagationTask = Task { [weak self] in
            try? await Task.sleep(nanoseconds: delay)
            guard !Task.isCancelled else { return }
            guard let self else { return }
            EditorPerformanceLog.info(
                "debouncedStorePropagation chars=\(self.markdown.count) mode=\(self.mode.rawValue) window=\(self.editWindow != nil)"
            )
            self.onMarkdownChange?(self.markdown)
            self.storePropagationTask = nil
        }
    }

    private static func normalizeLineEndings(_ markdown: String) -> String {
        // Keystroke path: skip allocation when the buffer is already LF-only.
        guard markdown.contains("\r") else { return markdown }
        return markdown
            .replacingOccurrences(of: "\r\n", with: "\n")
            .replacingOccurrences(of: "\r", with: "\n")
    }

    /// Always the full document (persist / PUT / outline).
    func getMarkdown() -> String { markdown }

    /// Visible UTF-16 offset in the mounted buffer (for scroll continuity across shifts).
    var onRequestVisibleLocalOffset: (() -> Int)?
    /// Restores scroll so `localUTF16` is near the top of the viewport after a remount.
    var onRestoreVisibleLocalOffset: ((Int) -> Void)?

    func focus() {
        onRequestFocus?()
    }

    func toggleBold() {
        applyFormat(.bold)
    }

    func toggleItalic() {
        applyFormat(.italic)
    }

    func toggleStrikethrough() {
        applyFormat(.strikethrough)
    }

    func toggleSuperscript() {
        applyFormat(.superscript)
    }

    func toggleSubscript() {
        applyFormat(.subscript)
    }

    func toggleUnderline() {
        applyFormat(.underline)
    }

    func toggleSmallcaps() {
        applyFormat(.smallcaps)
    }

    func insertInlineMath() {
        guard mode == .visual else { return }
        let source = liveText()
        let selectedRange = liveSelection(in: source)
        let result = MarkdownFormatting.insertInlineMath(text: source, selectedRange: selectedRange)
        commitEdit(result.newText, selection: result.newSelectedRange)
    }

    func insertDisplayMath() {
        guard mode == .visual else { return }
        let source = liveText()
        let selectedRange = liveSelection(in: source)
        let result = MarkdownFormatting.insertDisplayMath(text: source, selectedRange: selectedRange)
        commitEdit(result.newText, selection: result.newSelectedRange)
    }

    func insertCitation() {
        guard mode == .visual else { return }
        let source = liveText()
        let selectedRange = liveSelection(in: source)
        let result = MarkdownFormatting.insertCitation(text: source, selectedRange: selectedRange)
        commitEdit(result.newText, selection: result.newSelectedRange)
    }

    func setHeading(level: Int?) {
        applyFormat(.heading(level))
    }

    func toggleBulletList() {
        applyFormat(.bulletList)
    }

    func toggleOrderedList() {
        applyFormat(.orderedList)
    }

    func toggleDialogue() {
        applyFormat(.dialogue)
    }

    func toggleBlockquote() {
        applyFormat(.blockquote)
    }

    /// Mutates the current selection via `MarkdownFormatting`: reads the live text view
    /// contents + selection, applies the edit, then writes back atomically.
    private func applyFormat(_ command: FormatCommand) {
        guard mode == .visual else { return }
        let source = liveText()
        let selectedRange = liveSelection(in: source)
        let result = MarkdownFormatting.apply(text: source, selectedRange: selectedRange, command: command)
        commitEdit(result.newText, selection: result.newSelectedRange)
    }

    func setLink(url: URL?, label: String?) {
        guard mode == .visual else { return }
        guard let url, Self.isSafeLinkURL(url) else { return }
        let linkLabel = (label?.trimmingCharacters(in: .whitespacesAndNewlines)).flatMap {
            $0.isEmpty ? nil : $0
        } ?? "link"
        let snippet = CanonicalMarkdown.linkMarkdown(label: linkLabel, url: url)
        let source = liveText()
        let selectedRange = liveSelection(in: source)
        let result = MarkdownFormatting.insertingSnippet(snippet, into: source, selectedRange: selectedRange)
        commitEdit(result.newText, selection: result.newSelectedRange)
    }

    /// Allowlisted schemes for editor links (rejects javascript:/data:/…).
    static func isSafeLinkURL(_ url: URL) -> Bool {
        guard let scheme = url.scheme?.lowercased() else { return false }
        return ["http", "https", "mailto", "tel"].contains(scheme)
    }

    func requestLinkPrompt() {
        onRequestLinkPrompt?()
    }

    func requestChapterPrompt() {
        onRequestChapterPrompt?()
    }

    func insertChapter(title: String) {
        let escaped = title.trimmingCharacters(in: .whitespacesAndNewlines)
            .replacingOccurrences(of: "\"", with: "'")
        guard !escaped.isEmpty else { return }
        insertBlockAtSelection(CanonicalMarkdown.chapterMarker(title: escaped))
    }

    func updateChapterTitle(atLine line: Int, title: String) {
        guard mode == .visual else { return }
        let escaped = title.trimmingCharacters(in: .whitespacesAndNewlines)
            .replacingOccurrences(of: "\"", with: "'")
        guard !escaped.isEmpty else { return }
        commitFullDocumentChapterMutation { full, absoluteCaret in
            let next = ChapterMarkerMarkdown.rewriteChapterMarkerTitle(
                in: full,
                atLine: line,
                title: escaped
            )
            guard next != full else { return nil }
            return (next, absoluteCaret)
        }
    }

    func requestChapterRename(atLine line: Int, title: String) {
        onRequestChapterRenamePrompt?(line, title)
    }

    /// Inserts `[N](note:id)` after the selection so selected text is kept (web parity).
    func insertNoteLink(id: String, displayNumber: Int) {
        let snippet = CanonicalMarkdown.insertNoteLink(id: id, displayNumber: displayNumber)
        let source = liveText()
        let selectedRange = liveSelection(in: source)
        let insertAt = NSRange(location: selectedRange.location + selectedRange.length, length: 0)
        let result = MarkdownFormatting.insertingSnippet(snippet, into: source, selectedRange: insertAt)
        commitEdit(result.newText, selection: result.newSelectedRange)
    }

    func flushPendingEdits() {
        flushDebouncedStorePropagation()
    }

    /// Inserts a block-level snippet at the live selection (replacing any selected text),
    /// ensuring the marker starts on its own line. Falls back to append when no selection hook.
    private func insertBlockAtSelection(_ block: String) {
        guard onRequestSelection != nil || onRequestText != nil else {
            appendBlock(block)
            return
        }
        let source = liveText()
        let selectedRange = liveSelection(in: source)
        let ns = source as NSString
        let location = MarkdownFormatting.clamped(selectedRange, in: source).location
        let atLineStart = location == 0
            || (location > 0 && location <= ns.length && ns.character(at: location - 1) == 10 /* \n */)
        let snippet = (atLineStart ? "" : "\n") + block + "\n"
        let result = MarkdownFormatting.insertingSnippet(snippet, into: source, selectedRange: selectedRange)
        commitEdit(result.newText, selection: result.newSelectedRange)
    }

    private func appendBlock(_ block: String) {
        let base = markdown.trimmingCharacters(in: .newlines)
        let next: String
        if base.isEmpty {
            next = block + "\n"
        } else {
            next = base + "\n\n" + block + "\n"
        }
        // Full-doc path (no live selection).
        if editWindow != nil {
            markdown = next
            remountWindow(preferredAbsoluteOffset: (next as NSString).length)
            pendingWindowFocus = nil
            bumpExternalEpoch()
            onWindowRemount?()
            propagateMarkdownToStore()
        } else {
            setMarkdown(next)
        }
    }

    /// Prefer the live `UITextView` string so format math matches the visible selection.
    private func liveText() -> String {
        onRequestText?() ?? displayMarkdown
    }

    private func liveSelection(in text: String) -> NSRange {
        let raw = onRequestSelection?() ?? NSRange(location: (text as NSString).length, length: 0)
        return MarkdownFormatting.clamped(raw, in: text)
    }

    /// Non-empty live selection text for seeding find-on-open; nil when caret-only / empty.
    func selectedTextForFind() -> String? {
        let text = liveText()
        let range = liveSelection(in: text)
        guard range.length > 0 else { return nil }
        let ns = text as NSString
        guard NSMaxRange(range) <= ns.length else { return nil }
        let selected = ns.substring(with: range)
        return selected.isEmpty ? nil : selected
    }

    private func absoluteCaret(fromLocal local: Int) -> Int {
        absoluteOffset(fromLocal: local)
    }

    /// Chapter rename / move: mutate full markdown, repartition, remount, restore caret after apply.
    private func commitFullDocumentChapterMutation(
        _ mutate: (_ full: String, _ absoluteCaret: Int) -> (String, Int)?
    ) {
        let localSelection = liveSelection(in: liveText())
        let absolute = absoluteCaret(fromLocal: localSelection.location)
        guard let (nextFull, nextAbsolute) = mutate(markdown, absolute) else { return }
        markdown = nextFull
        remountWindow(preferredAbsoluteOffset: nextAbsolute)
        if var window = editWindow {
            window.focusAbsoluteOffset(nextAbsolute)
            editWindow = window
            markdown = window.fullContent
        }
        // Content always changed — stamp pending + bump so DualMode applies caret after buffer swap.
        let localHint = localRangeHint(
            forAbsolute: NSRange(location: nextAbsolute, length: 0)
        ) ?? NSRange(location: nextAbsolute, length: 0)
        stampWindowFocusPending(
            localHint: localHint,
            reason: .chapter,
            findActiveIndex: nil,
            absoluteLocation: nextAbsolute,
            absoluteLength: 0
        )
        flushDebouncedStorePropagation()
    }

    /// Writes the edit to the text view first (undoable), then syncs controller + store.
    /// `newText` is the **local** (mounted) buffer when the edit window is active.
    private func commitEdit(_ newText: String, selection: NSRange) {
        let clampedSelection = MarkdownFormatting.clamped(selection, in: newText)
        noteEditorActivity()
        if let onApplyEdit {
            onApplyEdit(newText, clampedSelection)
            if editWindow != nil {
                setMarkdown(newText, normalize: false)
            } else if markdown != newText {
                markdown = newText
                storePropagationTask?.cancel()
                storePropagationTask = nil
                onMarkdownChange?(newText)
            }
            return
        }
        setMarkdown(newText)
        onRestoreSelection?(clampedSelection)
    }
}
