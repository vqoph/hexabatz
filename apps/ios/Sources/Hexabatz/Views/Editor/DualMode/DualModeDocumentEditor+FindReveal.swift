import SwiftUI
import UIKit

extension DualModeDocumentEditor {
    /// Apply a window focus that was deferred until after an edit-window remount buffer swap.
    ///
    /// When `allowEagerSync` is true and the live buffer still shows the previous mount, push
    /// `displayMarkdown` into the text view immediately — do not wait for SwiftUI `updateUIView`
    /// (that refresh can stall until unrelated chrome like a menu forces a layout pass).
    func applyPendingWindowFocusIfNeeded(on textView: UITextView, allowEagerSync: Bool = false) {
        guard let pending = controller.pendingWindowFocus else { return }
        guard pending.epoch == controller.externalMarkdownEpoch else {
            DocumentFindLog.event(
                "onExternalMarkdownApplied skip=epochMismatch pendingEpoch=\(pending.epoch) liveEpoch=\(controller.externalMarkdownEpoch) reason=\(pending.reason.rawValue)"
            )
            return
        }

        let expectedDisplay = MarkdownTextEditor.displayText(
            from: controller.displayMarkdown,
            mode: controller.mode,
            style: settings.noteCitationStyle
        )
        let liveText = textView.text ?? ""
        if !WindowFocusApplyPolicy.isBufferSynced(
            textViewText: liveText,
            expectedDisplayText: expectedDisplay
        ) {
            if allowEagerSync {
                DocumentFindLog.event(
                    "onExternalMarkdownApplied eagerSync epoch=\(pending.epoch) reason=\(pending.reason.rawValue) liveLen=\((liveText as NSString).length) expectedLen=\((expectedDisplay as NSString).length)"
                )
                syncMountedBuffer(expectedDisplay, to: textView)
            } else {
                DocumentFindLog.event(
                    "onExternalMarkdownApplied defer=bufferNotSynced epoch=\(pending.epoch) reason=\(pending.reason.rawValue) liveLen=\((liveText as NSString).length) expectedLen=\((expectedDisplay as NSString).length)"
                )
                // Epoch may already be consumed by updateUIView while the box/callback raced —
                // retry once on the next turn after SwiftUI lands the buffer.
                DispatchQueue.main.async { [self] in
                    applyPendingWindowFocusIfNeeded(on: textView, allowEagerSync: true)
                }
                return
            }
        }

        controller.pendingWindowFocus = nil
        DocumentFindLog.event(
            "onExternalMarkdownApplied applyDeferred epoch=\(pending.epoch) reason=\(pending.reason.rawValue) findActive=\(pending.findActiveIndex.map(String.init) ?? "nil") abs=\(pending.absoluteLocation)+\(pending.absoluteLength) localHint=\(pending.localHint.location)+\(pending.localHint.length) textLen=\((textView.text as NSString?)?.length ?? 0)"
        )
        switch pending.reason {
        case .find:
            let activeIndex = pending.findActiveIndex ?? findController.activeIndex
            Self.resolveAndApplyFindReveal(
                controller: controller,
                findController: findController,
                activeIndex: activeIndex,
                to: textView,
                deferred: true
            )
        case .outline:
            textView.revealRange(pending.localHint, pinToTop: true)
        case .chapter:
            textView.revealRange(pending.localHint, pinToTop: false)
        }
    }

    /// Re-paint / re-scroll the active Find hit after SwiftUI commits an external buffer
    /// or visual pass. Does **not** call `prepareWindowFocus` (no remount) — only safe when
    /// the live text view already shows the mount that contains the active match.
    func repaintActiveFindHighlightIfNeeded(on textView: UITextView) {
        guard controller.pendingWindowFocus == nil else { return }
        guard findController.isOpen, !findController.matches.isEmpty else { return }
        DocumentFindLog.event(
            "repaintFind afterExternalApply activeIndex=\(findController.activeIndex)/\(findController.matches.count)"
        )
        Self.resolveAndApplyFindReveal(
            controller: controller,
            findController: findController,
            activeIndex: findController.activeIndex,
            to: textView,
            deferred: true,
            clearOnFailure: false
        )
    }

    /// Push the controller's mounted display string into the live text view (undo-safe).
    func syncMountedBuffer(_ display: String, to textView: UITextView) {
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
        MarkdownTextEditor.applyTextPreservingUndo(display, to: textView)
    }

    func applyOutlineReveal(_ local: NSRange) {
        if let textView = textViewBox.textView {
            textView.revealRange(local, pinToTop: true)
            pendingLocalReveal = nil
        } else {
            pendingLocalReveal = local
        }
    }


    func wireFindController(textView: UITextView) {
        findController.bindEditor(controller)
        findController.onRevealMatch = { [self] match in
            // Highlight only the active match; full `matches` stay in the controller for "N of M".
            // Do not steal first responder from the find bar — scrolling/selection still work.
            let activeIndex = findController.activeIndex
            let abs = match.segments.first.map { "\($0.location)+\($0.length)" } ?? "nil"
            DocumentFindLog.event(
                "revealMatch start activeIndex=\(activeIndex)/\(findController.matches.count) abs=\(abs) query=\(DocumentFindLog.preview(findController.query))"
            )
            guard let segment = match.segments.first else {
                DocumentFindHighlight.clear(in: textView)
                DocumentFindLog.event(
                    "revealMatch abort=noSegment activeIndex=\(activeIndex)"
                )
                return
            }
            switch controller.prepareWindowFocus(
                .absoluteUTF16(location: segment.location, length: segment.length),
                reason: .find,
                findActiveIndex: activeIndex
            ) {
            case .ready:
                Self.resolveAndApplyFindReveal(
                    controller: controller,
                    findController: findController,
                    activeIndex: activeIndex,
                    to: textView,
                    deferred: false
                )
            case .remountPending(let epoch, _):
                // Do not wait on SwiftUI alone — menu/chrome refresh was unblocking this path.
                let action = WindowFocusApplyPolicy.remountAction(hasTextView: true)
                DocumentFindLog.event(
                    "revealMatch remountPending activeIndex=\(activeIndex) epoch=\(epoch) action=\(String(describing: action)) becomeFirstResponder=false"
                )
                applyPendingWindowFocusIfNeeded(on: textView, allowEagerSync: true)
            case nil:
                DocumentFindHighlight.clear(in: textView)
                DocumentFindLog.event(
                    "revealMatch abort=prepareFailed activeIndex=\(activeIndex)"
                )
            }
        }
        findController.onClearHighlights = { [controller] in
            controller.pendingWindowFocus = nil
            DocumentFindHighlight.clear(in: textView)
            DocumentFindLog.event("clearHighlights")
        }
    }

    /// Re-find / map absolute active match onto the live UITextView, then paint + scroll.
    /// Mirrors web `buildVisualHighlightMeta` (not blind absolute−mountedStart arithmetic).
    fileprivate static func resolveAndApplyFindReveal(
        controller: DocumentEditorController,
        findController: DocumentFindController,
        activeIndex: Int,
        to textView: UITextView,
        deferred: Bool,
        clearOnFailure: Bool = true
    ) {
        let mountedText = textView.text ?? ""
        let textLen = (mountedText as NSString).length
        let space = controller.editWindowCoordinateSpace
        let query = findController.query
        let caseSensitive = findController.caseSensitive

        DocumentFindLog.event(
            "resolvePaint start deferred=\(deferred) activeIndex=\(activeIndex) mountedAbs=\(space.mountedAbsoluteStart)+\(space.mountedAbsoluteLength) textLen=\(textLen) query=\(DocumentFindLog.preview(query))"
        )

        let plan = DocumentFindRevealMapping.resolveMountedPaint(
            absoluteMatches: findController.matches,
            activeIndex: activeIndex,
            query: query,
            caseSensitive: caseSensitive,
            mountedText: mountedText,
            coordinateSpace: space,
            findInMounted: { text, q, cs in
                HexabatzCoreBridge.findVisibleText(
                    markdown: text,
                    query: q,
                    caseSensitive: cs
                )
            }
        )

        guard let plan, let primary = plan.ranges.first else {
            if clearOnFailure {
                DocumentFindHighlight.clear(in: textView)
            }
            DocumentFindLog.event(
                "resolvePaint abort=nil deferred=\(deferred) activeIndex=\(activeIndex) textLen=\(textLen) clear=\(clearOnFailure)"
            )
            return
        }

        let actual = DocumentFindLog.substringPreview(mountedText, range: primary)
        DocumentFindLog.event(
            "resolvePaint ok strategy=\(plan.strategy.rawValue) arithmeticMismatch=\(plan.arithmeticMismatchedQuery) mountedActive=\(plan.mountedActiveIndex) local=\(primary.location)+\(primary.length) actual=\"\(actual)\" query=\"\(DocumentFindLog.preview(query))\""
        )

        applyFindReveal(
            ranges: plan.ranges,
            activeIndex: activeIndex,
            to: textView,
            deferred: deferred
        )
    }

    /// Paint + select + scroll local UTF-16 find ranges on the live text view.
    fileprivate static func applyFindReveal(
        ranges: [NSRange],
        activeIndex: Int,
        to textView: UITextView,
        deferred: Bool
    ) {
        let text = textView.text ?? ""
        let clampedRanges = ranges.compactMap { range -> NSRange? in
            let clamped = MarkdownFormatting.clamped(range, in: text)
            guard clamped.length > 0 else { return nil }
            return clamped
        }
        guard let primary = clampedRanges.first else {
            DocumentFindLog.event(
                "paintScroll abort=clampedEmpty activeIndex=\(activeIndex) deferred=\(deferred)"
            )
            return
        }
        let paintStart = ContinuousClock.now
        DocumentFindHighlight.apply(
            ranges: clampedRanges.map { (range: $0, isActive: true) },
            to: textView
        )
        textView.revealRange(primary, pinToTop: false)
        let paintMs = EditorPerformanceLog.elapsedMilliseconds(since: paintStart)
        DocumentFindLog.event(
            "paintScroll ok activeIndex=\(activeIndex) deferred=\(deferred) local=\(primary.location)+\(primary.length) textLen=\((text as NSString).length) paintMs=\(paintMs) becomeFirstResponder=false"
        )
    }

}
