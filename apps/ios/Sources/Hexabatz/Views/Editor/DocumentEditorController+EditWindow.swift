import Foundation
import Observation

extension DocumentEditorController {
    enum WindowEdgeLoad: Equatable {
        case top
        case bottom
    }

    /// Markdown the `UITextView` should display (mounted window or full doc).
    var displayMarkdown: String {
        editWindow?.mountedMarkdown ?? markdown
    }

    var isEditWindowActive: Bool { editWindow != nil }

    /// Absolute ↔ local mapping for the current mount (full doc when no window).
    var editWindowCoordinateSpace: EditWindowCoordinateSpace {
        if let window = editWindow {
            return .from(window: window)
        }
        return .fullDocument(utf16Length: (markdown as NSString).length)
    }

    /// Maps a UTF-16 offset in the mounted buffer to an absolute document offset.
    /// Identity when no edit window is active.
    func absoluteOffset(fromLocal local: Int) -> Int {
        editWindow?.absoluteOffset(fromLocal: local) ?? local
    }

    /// Maps an absolute UTF-16 offset into the mounted buffer (nil when outside the window).
    func localOffset(fromAbsolute absolute: Int) -> Int? {
        if let window = editWindow {
            return window.localOffset(fromAbsolute: absolute)
        }
        return editWindowCoordinateSpace.localOffset(fromAbsolute: absolute)
    }

    func bindMarkdown(_ value: String) {
        guard markdown != value || editWindowNeedsRebuild(for: value) else { return }
        markdown = value
        remountWindow(preferredAbsoluteOffset: editWindow?.mountedAbsoluteRange.location ?? 0)
        pendingWindowFocus = nil
        bumpExternalEpoch()
    }

    /// Prepares outline / Find / chapter focus: shifts the window if needed and returns local UTF-16.
    @discardableResult
    func prepareWindowFocus(
        _ target: WindowFocusTarget,
        reason: WindowFocusReason,
        findActiveIndex: Int? = nil
    ) -> WindowFocusPreparation? {
        pendingWindowFocus = nil

        let absolute: NSRange
        switch target {
        case .globalLine(let globalLine):
            guard globalLine >= 1 else {
                logPrepareAbort(reason: reason, detail: "abort=badLine line=\(globalLine)")
                return nil
            }
            absolute = NSRange(
                location: DocumentEditWindow.utf16Offset(ofGlobalLine: globalLine, in: markdown),
                length: 0
            )
        case .absoluteUTF16(let location, let length):
            absolute = NSRange(location: max(0, location), length: max(0, length))
        }

        let beforeRange = editWindow?.mountedAbsoluteRange
        logPrepare(
            reason: reason,
            detail: "prepareWindowFocus start reason=\(reason.rawValue) target=\(Self.formatTarget(target)) abs=\(absolute.location)+\(absolute.length) mountedBefore=\(Self.formatRange(beforeRange)) window=\(editWindow != nil) findActive=\(findActiveIndex.map(String.init) ?? "nil")"
        )

        guard var window = editWindow else {
            let local = absolute
            logPrepare(
                reason: reason,
                detail: "prepareWindowFocus ready reason=\(reason.rawValue) window=false local=\(local.location)+\(local.length)"
            )
            return .ready(local: local)
        }

        // Fast path: absolute target already inside the mounted slice — no focus/remount.
        if case .absoluteUTF16 = target,
           let local = DocumentFindRevealMapping.localRange(
               forAbsolute: absolute,
               localOffsetFromAbsolute: { window.localOffset(fromAbsolute: $0) }
           )
        {
            logPrepare(
                reason: reason,
                detail: "prepareWindowFocus ready reason=\(reason.rawValue) remountNeeded=false local=\(local.location)+\(local.length) mounted=\(Self.formatRange(window.mountedAbsoluteRange))"
            )
            return .ready(local: local)
        }

        // Snapshot BEFORE focus. `DocumentEditWindow` is a struct around a UniFFI handle
        // (reference): `var window = editWindow` aliases the same handle, so comparing
        // `window` to `editWindow` after `focus*` always looks "unchanged" and we wrongly
        // return `.ready` while the UITextView still shows the previous mount.
        let beforeCenter = window.centerIndex
        let beforeMountedRange = window.mountedAbsoluteRange

        switch target {
        case .globalLine(let globalLine):
            window.focusGlobalLine(globalLine)
        case .absoluteUTF16(let location, _):
            window.focusAbsoluteOffset(location)
        }

        let changed = window.centerIndex != beforeCenter
            || window.mountedAbsoluteRange != beforeMountedRange
        editWindow = window
        markdown = window.fullContent

        guard let local = localRangeHint(forAbsolute: absolute) else {
            logPrepareAbort(
                reason: reason,
                detail: "abort=stillOutsideWindow abs=\(absolute.location) mounted=\(Self.formatRange(window.mountedAbsoluteRange))"
            )
            return nil
        }

        if changed {
            let pending = stampWindowFocusPending(
                localHint: local,
                reason: reason,
                findActiveIndex: findActiveIndex,
                absoluteLocation: absolute.location,
                absoluteLength: absolute.length
            )
            logPrepare(
                reason: reason,
                detail: "prepareWindowFocus remountPending reason=\(reason.rawValue) epoch=\(pending.epoch) local=\(local.location)+\(local.length) findActive=\(findActiveIndex.map(String.init) ?? "nil")"
            )
            return .remountPending(epoch: pending.epoch, localHint: local)
        }

        logPrepare(
            reason: reason,
            detail: "prepareWindowFocus ready reason=\(reason.rawValue) local=\(local.location)+\(local.length) mounted=\(Self.formatRange(window.mountedAbsoluteRange))"
        )
        return .ready(local: local)
    }

    /// Scroll-near-edge: show loader and shift when a neighbor beyond the window exists.
    func noteScrollNearEdge(_ edge: WindowEdgeLoad, isFirstResponder: Bool) {
        guard let window = editWindow else { return }
        // Ignore while a shift is already in flight.
        guard windowEdgeLoading == nil else { return }
        let canLoad: Bool
        switch edge {
        case .top: canLoad = window.canShiftBackward
        case .bottom: canLoad = window.canShiftForward
        }
        guard canLoad else { return }

        let elapsed = nanosecondsSinceLastEdit()
        guard DocumentEditWindowPolicy.canShiftWindow(
            isFirstResponder: isFirstResponder,
            nanosecondsSinceLastEdit: elapsed
        ) else {
            // Defer until quiet — keep loader visible so the user knows work is pending.
            windowEdgeLoading = edge
            scheduleDeferredEdgeShift(edge)
            return
        }

        performEdgeShift(edge)
    }

    func clearEdgeLoading() {
        pendingEdgeShiftTask?.cancel()
        pendingEdgeShiftTask = nil
        edgeShiftTask?.cancel()
        edgeShiftTask = nil
        windowEdgeLoading = nil
    }

    /// Call when the user selects the entire mounted buffer (select-all).
    func notePossibleSelectAll(selectedRange: NSRange, textUTF16Length: Int) {
        guard editWindow != nil else { return }
        guard textUTF16Length > 0, selectedRange.length == textUTF16Length else { return }
        let now = DispatchTime.now().uptimeNanoseconds
        if let last = lastSelectionLimitNoticeUptime, now &- last < 2_000_000_000 {
            return
        }
        lastSelectionLimitNoticeUptime = now
        selectionLimitedToastToken &+= 1
    }

    /// Maps an absolute UTF-16 break position onto the mounted buffer (PageFlow).
    func localOffsetForPagination(absoluteUTF16: Int) -> Int? {
        guard let window = editWindow else { return absoluteUTF16 }
        return window.localOffset(fromAbsolute: absoluteUTF16)
    }

    /// When the edit window is active, splices local buffer edits into full document storage.
    /// Returns `true` if the edit was handled by the window path (including no-op).
    func applyMountedBufferEdit(_ value: String) -> Bool {
        guard var window = editWindow else { return false }
        let mounted = window.mountedMarkdown
        if EditWindowPersistPolicy.shouldIgnoreLocalEdit(localMarkdown: value, mountedMarkdown: mounted) {
            return true
        }
        noteEditorActivity()
        window.splice(localMarkdown: value)
        editWindow = window
        markdown = window.fullContent
        propagateMarkdownToStore()
        return true
    }

    /// Activates the sliding window when content crosses the threshold mid-session.
    func activateEditWindowIfNeeded(for value: String) {
        guard DocumentEditWindowPolicy.shouldUseWindow(contentUTF16Count: (value as NSString).length),
              editWindow == nil
        else { return }
        remountWindow(preferredAbsoluteOffset: 0)
        pendingWindowFocus = nil
        bumpExternalEpoch()
    }

    func remountWindow(preferredAbsoluteOffset: Int) {
        if let window = DocumentEditWindow.make(
            fullContent: markdown,
            preferredAbsoluteOffset: preferredAbsoluteOffset
        ) {
            editWindow = window
            EditorPerformanceLog.info(
                "editWindowMount segments=\(window.segmentCount) center=\(window.centerIndex) mountedChars=\(window.mountedAbsoluteRange.length)"
            )
        } else {
            editWindow = nil
        }
    }

    func bumpExternalEpoch() {
        externalMarkdownEpoch &+= 1
        MarkdownTextEditorUpdatePass.publishExternalMarkdownEpoch(externalMarkdownEpoch)
    }

    func noteEditorActivity() {
        lastEditDispatchUptimeNanoseconds = DispatchTime.now().uptimeNanoseconds
        onEditorActivity?()
    }

    /// Mounted absolute UTF-16 meta for find paint resolution (full doc when no window).
    func findMountedAbsoluteMeta() -> (start: Int, length: Int) {
        let space = editWindowCoordinateSpace
        return (space.mountedAbsoluteStart, space.mountedAbsoluteLength)
    }

    /// Stash a pending focus before bumping epoch so Observation cannot race past an empty pending.
    @discardableResult
    func stampWindowFocusPending(
        localHint: NSRange,
        reason: WindowFocusReason,
        findActiveIndex: Int?,
        absoluteLocation: Int,
        absoluteLength: Int
    ) -> PendingWindowFocus {
        let nextEpoch = externalMarkdownEpoch &+ 1
        let pending = PendingWindowFocus(
            epoch: nextEpoch,
            localHint: localHint,
            reason: reason,
            findActiveIndex: findActiveIndex,
            absoluteLocation: absoluteLocation,
            absoluteLength: absoluteLength
        )
        pendingWindowFocus = pending
        bumpExternalEpoch()
        onWindowRemount?()
        return pending
    }

    /// Local UTF-16 range for an absolute segment in the current mount.
    func localRangeHint(forAbsolute absolute: NSRange) -> NSRange? {
        if let window = editWindow {
            return DocumentFindRevealMapping.localRange(
                forAbsolute: absolute,
                localOffsetFromAbsolute: { window.localOffset(fromAbsolute: $0) }
            )
        }
        return editWindowCoordinateSpace.localRange(forAbsolute: absolute)
    }

    private func editWindowNeedsRebuild(for value: String) -> Bool {
        let should = DocumentEditWindowPolicy.shouldUseWindow(
            contentUTF16Count: (value as NSString).length
        )
        return should != (editWindow != nil)
    }

    private func nanosecondsSinceLastEdit() -> UInt64? {
        guard let last = lastEditDispatchUptimeNanoseconds else { return nil }
        return DispatchTime.now().uptimeNanoseconds &- last
    }

    private func scheduleDeferredEdgeShift(_ edge: WindowEdgeLoad) {
        pendingEdgeShiftTask?.cancel()
        pendingEdgeShiftTask = Task { [weak self] in
            let quiet = DocumentEditWindowPolicy.typingQuietPeriodNanoseconds
            try? await Task.sleep(nanoseconds: quiet)
            guard !Task.isCancelled else { return }
            guard let self else { return }
            let elapsed = self.nanosecondsSinceLastEdit() ?? quiet
            guard elapsed >= quiet else {
                self.scheduleDeferredEdgeShift(edge)
                return
            }
            self.performEdgeShift(edge)
        }
    }

    private func performEdgeShift(_ edge: WindowEdgeLoad) {
        guard editWindow != nil else {
            clearEdgeLoading()
            return
        }
        windowEdgeLoading = edge
        edgeShiftTask?.cancel()
        edgeShiftTask = Task { @MainActor [weak self] in
            guard let self else { return }
            let shownAt = DispatchTime.now().uptimeNanoseconds
            // Yield one run loop so SwiftUI can paint the loader before the sync remount.
            await Task.yield()
            guard !Task.isCancelled else { return }

            guard var window = self.editWindow else {
                self.clearEdgeLoading()
                return
            }
            let visibleLocal = self.onRequestVisibleLocalOffset?() ?? 0
            let visibleAbsolute = window.absoluteOffset(fromLocal: visibleLocal)
            let delta = edge == .top ? -1 : 1
            guard window.shift(by: delta) else {
                self.clearEdgeLoading()
                return
            }
            self.editWindow = window
            self.markdown = window.fullContent
            self.pendingWindowFocus = nil
            self.bumpExternalEpoch()
            self.onWindowRemount?()

            let restoreLocal: Int
            if let mapped = window.localOffset(fromAbsolute: visibleAbsolute) {
                restoreLocal = mapped
            } else if edge == .bottom {
                restoreLocal = max(0, window.mountedAbsoluteRange.length / 3)
            } else {
                restoreLocal = max(0, window.mountedAbsoluteRange.length * 2 / 3)
            }

            EditorPerformanceLog.info(
                "editWindowShift edge=\(edge) center=\(window.centerIndex) mountedChars=\(window.mountedAbsoluteRange.length)"
            )

            // Remount is applied asynchronously via SwiftUI — restore scroll after the buffer lands.
            try? await Task.sleep(nanoseconds: 32_000_000)
            guard !Task.isCancelled else { return }
            self.onRestoreVisibleLocalOffset?(restoreLocal)

            let minDisplay = DocumentEditWindowPolicy.minimumLoaderDisplayNanoseconds
            let elapsed = DispatchTime.now().uptimeNanoseconds &- shownAt
            if elapsed < minDisplay {
                try? await Task.sleep(nanoseconds: minDisplay - elapsed)
            }
            guard !Task.isCancelled else { return }
            self.windowEdgeLoading = nil
            self.edgeShiftTask = nil
        }
    }

    private func logPrepare(reason: WindowFocusReason, detail: String) {
        // Keep Find sequences filterable; outline/chapter only when they share the remount pipe.
        if reason == .find || reason == .outline || reason == .chapter {
            DocumentFindLog.event(detail)
        }
    }

    private func logPrepareAbort(reason: WindowFocusReason, detail: String) {
        logPrepare(reason: reason, detail: "prepareWindowFocus \(detail)")
    }

    private static func formatRange(_ range: NSRange?) -> String {
        guard let range else { return "nil" }
        return "\(range.location)+\(range.length)"
    }

    private static func formatTarget(_ target: WindowFocusTarget) -> String {
        switch target {
        case .globalLine(let line):
            return "globalLine(\(line))"
        case .absoluteUTF16(let location, let length):
            return "absoluteUTF16(\(location)+\(length))"
        }
    }
}
