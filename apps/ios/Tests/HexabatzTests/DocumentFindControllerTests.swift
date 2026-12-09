import Foundation
import Testing
@testable import Hexabatz

@Suite("DocumentFindController")
@MainActor
struct DocumentFindControllerTests {
    @Test("Immediate refresh updates matches and clears isSearching")
    func refreshMatchesUpdatesCounter() async {
        let controller = DocumentFindController()
        var revealed = 0
        controller.bindMarkdownProvider { "Hello world — hello again." }
        controller.onRevealMatch = { _ in revealed += 1 }

        controller.query = "hello"
        controller.refreshMatches()

        await waitUntilSearchComplete(controller)

        #expect(!controller.isSearching)
        #expect(controller.isSearchComplete)
        #expect(controller.matches.count == 2)
        #expect(controller.activeIndex == 0)
        #expect(controller.scanScope == .full)
        #expect(revealed == 1)
    }

    @Test("Empty query clears matches without leaving isSearching stuck")
    func emptyQueryClears() async {
        let controller = DocumentFindController()
        controller.bindMarkdownProvider { "needle in haystack" }
        controller.query = "needle"
        controller.refreshMatches()

        await waitUntilSearchComplete(controller)
        #expect(controller.matches.count == 1)

        controller.query = "   "
        controller.scheduleRefreshMatches()

        #expect(!controller.isSearching)
        #expect(controller.isSearchComplete)
        #expect(controller.matches.isEmpty)
        #expect(controller.activeIndex == 0)
    }

    @Test("Queries shorter than minFindQueryLength clear like empty")
    func shortQueryClearsLikeEmpty() async {
        let controller = DocumentFindController()
        controller.bindMarkdownProvider { "needle in haystack" }
        controller.query = "needle"
        controller.refreshMatches()

        await waitUntilSearchComplete(controller)
        #expect(controller.matches.count == 1)

        controller.query = "ab"
        controller.scheduleRefreshMatches()

        #expect(!controller.isSearching)
        #expect(controller.isSearchComplete)
        #expect(controller.matches.isEmpty)
        #expect(controller.activeIndex == 0)
        #expect(DocumentFindModels.minFindQueryLength == 3)
        #expect(DocumentFindModels.maxFindMatches == 10_000)
        #expect(!DocumentFindModels.isFindQueryActionable("ab"))
        #expect(DocumentFindModels.isFindQueryActionable("abc"))
        #expect(!DocumentFindModels.isFindMatchCapReached(9_999))
        #expect(DocumentFindModels.isFindMatchCapReached(10_000))
        #expect(DocumentFindModels.formatMatchTotal(42) == "42")
        #expect(DocumentFindModels.formatMatchTotal(10_000) == "more than 10000")
    }

    @Test("Debounced refresh still lands results after quiet period")
    func debouncedRefreshLands() async throws {
        let controller = DocumentFindController()
        controller.bindMarkdownProvider { "alpha beta alpha" }
        controller.query = "alpha"
        controller.scheduleRefreshMatches()

        #expect(controller.isSearching)
        #expect(!controller.isSearchComplete)

        try await Task.sleep(nanoseconds: 350_000_000)

        #expect(!controller.isSearching)
        #expect(controller.isSearchComplete)
        #expect(controller.matches.count == 2)
    }

    @Test("Mounted scan remaps local UTF-16 match locations to absolute")
    func mountedScanRemapsAbsoluteOffsets() async {
        let controller = DocumentFindController()
        let baseOffset = 1_000
        // Single-segment full body so dual-phase skips progressive full.
        controller.bindScanSource {
            .mounted(markdown: "find me here and find me there") { local in
                local + baseOffset
            }
        }
        controller.bindFullMarkdownProvider { "find me here and find me there" }
        controller.query = "find"
        controller.refreshMatches()

        await waitUntilSearchComplete(controller)

        #expect(!controller.isSearching)
        #expect(controller.isSearchComplete)
        #expect(controller.scanScope == .mounted)
        #expect(controller.matches.count == 2)
        for match in controller.matches {
            for segment in match.segments {
                #expect(segment.location >= baseOffset)
            }
        }
        // First "find" starts at local 0 → absolute 1000.
        #expect(controller.matches[0].segments[0].location == baseOffset)
    }

    @Test("Dual-phase auto full scan finds absolute matches outside mounted slice")
    func dualPhaseFindsOffWindowHits() async {
        let controller = DocumentFindController()
        let full = "mounted only\n\n<!-- section:chapter title=\"Two\" -->\n\nneedle in chapter two"
        controller.bindScanSource {
            .mounted(markdown: "mounted only") { $0 }
        }
        controller.bindFullMarkdownProvider { full }
        controller.query = "needle"
        controller.refreshMatches()

        // Mounted phase (debounce 0) should finish quickly with 0 hits; full still pending.
        for _ in 0 ..< 50 {
            if !controller.matches.isEmpty || controller.scanScope == .fullProgressive {
                break
            }
            if controller.isSearchComplete { break }
            await Task.yield()
            try? await Task.sleep(nanoseconds: 20_000_000)
        }

        await waitUntilSearchComplete(controller, maxIterations: 150)

        #expect(!controller.isSearching)
        #expect(controller.isSearchComplete)
        #expect(controller.scanScope == .fullProgressive)
        #expect(controller.matches.count == 1)
        let location = controller.matches[0].segments[0].location
        #expect(location > ("mounted only" as NSString).length)
    }

    @Test("New query cancels in-flight progressive full scan")
    func newQueryCancelsProgressiveScan() async {
        let controller = DocumentFindController()
        // Large body so progressive has work to cancel.
        let chunk = String(repeating: "lorem ipsum dolor sit amet. ", count: 2000)
        let full = (0 ..< 8).map { "<!-- section:chapter title=\"C\($0)\" -->\n\n\(chunk)" }
            .joined(separator: "\n\n")
        controller.bindScanSource {
            .mounted(markdown: "nope") { $0 }
        }
        controller.bindFullMarkdownProvider { full }
        controller.query = "zzzz-missing"
        controller.refreshMatches()

        // Let dual-phase enter full progressive.
        for _ in 0 ..< 80 {
            if controller.scanScope == .fullProgressive { break }
            await Task.yield()
            try? await Task.sleep(nanoseconds: 25_000_000)
        }
        #expect(controller.scanScope == .fullProgressive || controller.isSearching)

        controller.query = "other"
        controller.scheduleRefreshMatches()

        for _ in 0 ..< 50 {
            if controller.scanScope == .mounted { break }
            await Task.yield()
            try? await Task.sleep(nanoseconds: 20_000_000)
        }

        #expect(controller.scanScope == .mounted)
    }

    @Test("Replace is no-op until isSearchComplete")
    func replaceBlockedUntilSearchComplete() async {
        let controller = DocumentFindController()
        var applied: [String] = []
        controller.bindMarkdownProvider { "alpha beta alpha" }
        controller.onApplyMarkdown = { applied.append($0) }
        controller.query = "alpha"
        controller.replacement = "ALPHA"
        controller.scheduleRefreshMatches()

        #expect(!controller.isSearchComplete)
        controller.replaceCurrent(isReadOnly: false)
        controller.replaceAll(isReadOnly: false)
        #expect(applied.isEmpty)

        await waitUntilSearchComplete(controller)
        #expect(controller.isSearchComplete)
        #expect(controller.matches.count == 2)

        controller.replaceCurrent(isReadOnly: false)
        #expect(applied.count == 1)
        #expect(!controller.isSearchComplete) // dual-phase restarted after replace
    }

    @Test("openFind(false) preserves an already-open replace panel")
    func openFindPreservesShowReplace() {
        let controller = DocumentFindController()
        controller.bindMarkdownProvider { "hello world" }
        controller.openFind(showReplace: true)
        #expect(controller.isOpen)
        #expect(controller.showReplace)

        controller.openFind(showReplace: false)
        #expect(controller.isOpen)
        #expect(controller.showReplace)
    }

    @Test("setShowReplace toggles the replace row")
    func setShowReplaceToggles() {
        let controller = DocumentFindController()
        controller.openFind(showReplace: false)
        #expect(!controller.showReplace)
        controller.setShowReplace(true)
        #expect(controller.showReplace)
        controller.setShowReplace(false)
        #expect(!controller.showReplace)
    }

    @Test("openFind seeds query from selectionTextProvider when non-empty")
    func openFindSeedsQueryFromSelection() {
        let controller = DocumentFindController()
        controller.bindMarkdownProvider { "hello world hello" }
        controller.query = "keep-me"
        controller.selectionTextProvider = { "hello" }

        controller.openFind(showReplace: false)

        #expect(controller.isOpen)
        #expect(controller.query == "hello")
    }

    @Test("openFind keeps query when selection is empty")
    func openFindKeepsQueryWhenSelectionEmpty() {
        let controller = DocumentFindController()
        controller.bindMarkdownProvider { "hello world" }
        controller.query = "keep-me"
        controller.selectionTextProvider = { "" }

        controller.openFind(showReplace: false)

        #expect(controller.query == "keep-me")
    }

    @Test("Scan source remappedMatches is identity for full scope")
    func fullScopeRemapIsIdentity() {
        let matches = [
            DocumentFindMatch(segments: [DocumentFindSegment(location: 5, length: 3)]),
        ]
        let source = DocumentFindScanSource.fullDocument("abc")
        #expect(source.remappedMatches(matches) == matches)
    }

    @Test("mergeMatches dedups overlap identities, sorts, and respects cap")
    func mergeMatchesDedupsAndCaps() {
        let a = DocumentFindMatch(segments: [DocumentFindSegment(location: 20, length: 3)])
        let b = DocumentFindMatch(segments: [DocumentFindSegment(location: 20, length: 3)])
        let c = DocumentFindMatch(segments: [DocumentFindSegment(location: 10, length: 3)])
        let merged = DocumentFindModels.mergeMatches(existing: [a], incoming: [b, c], cap: 2)
        #expect(merged.count == 2)
        // Sorted by absolute offset: 10 then 20.
        #expect(merged[0].segments[0].location == 10)
        #expect(merged[1].segments[0].location == 20)

        let capped = DocumentFindModels.mergeMatches(
            existing: [a],
            incoming: [c],
            cap: 1
        )
        #expect(capped.count == 1)
    }

    @Test("rangeWithOverlap extends segment without exceeding document length")
    func rangeWithOverlapClamps() {
        let range = DocumentFindModels.rangeWithOverlap(
            segment: NSRange(location: 0, length: 10),
            overlap: 5,
            documentUTF16Length: 12
        )
        #expect(range.location == 0)
        #expect(range.length == 12)
    }

    @Test("Reveal mapping converts absolute UTF-16 into mounted-local NSRange")
    func revealMappingAbsoluteToLocal() {
        let mountedStart = 1_000
        let mountedLength = 50
        let localOffset: (Int) -> Int? = { absolute in
            guard absolute >= mountedStart, absolute <= mountedStart + mountedLength else {
                return nil
            }
            return absolute - mountedStart
        }

        let inside = DocumentFindRevealMapping.localRange(
            forAbsolute: NSRange(location: 1_010, length: 4),
            localOffsetFromAbsolute: localOffset
        )
        #expect(inside == NSRange(location: 10, length: 4))

        let outside = DocumentFindRevealMapping.localRange(
            forAbsolute: NSRange(location: 50, length: 4),
            localOffsetFromAbsolute: localOffset
        )
        #expect(outside == nil)

        // End past mounted end: fall back to start+length when end map is nil.
        let straddlingEnd = DocumentFindRevealMapping.localRange(
            forAbsolute: NSRange(location: 1_040, length: 20),
            localOffsetFromAbsolute: { absolute in
                guard absolute >= mountedStart, absolute < mountedStart + mountedLength else {
                    return nil
                }
                return absolute - mountedStart
            }
        )
        #expect(straddlingEnd == NSRange(location: 40, length: 20))
    }

    @Test("Reveal mapping is identity when absolute already local")
    func revealMappingIdentityWithoutWindow() {
        let range = DocumentFindRevealMapping.localRange(
            forAbsolute: NSRange(location: 12, length: 3),
            localOffsetFromAbsolute: { $0 }
        )
        #expect(range == NSRange(location: 12, length: 3))
    }

    @Test("resolveMountedPaint uses absoluteLocal when substring matches query")
    func resolveMountedPaintAbsoluteLocal() {
        let mounted = "aaa needle bbb needle ccc"
        let mountedStart = 100
        let space = EditWindowCoordinateSpace(
            mountedAbsoluteStart: mountedStart,
            mountedAbsoluteLength: (mounted as NSString).length
        )
        let matches = [
            DocumentFindMatch(segments: [DocumentFindSegment(location: 104, length: 6)]),
            DocumentFindMatch(segments: [DocumentFindSegment(location: 115, length: 6)]),
        ]
        let plan = DocumentFindRevealMapping.resolveMountedPaint(
            absoluteMatches: matches,
            activeIndex: 1,
            query: "needle",
            caseSensitive: false,
            mountedText: mounted,
            coordinateSpace: space,
            findInMounted: { _, _, _ in
                Issue.record("refind should not run on absoluteLocal path")
                return []
            }
        )
        #expect(plan?.strategy == .absoluteLocal)
        #expect(plan?.ranges == [NSRange(location: 15, length: 6)])
        #expect(plan?.mountedActiveIndex == 1)
        #expect(plan?.arithmeticMismatchedQuery == false)
    }

    @Test("resolveMountedPaint remountRefind when absolute arithmetic misses query")
    func resolveMountedPaintRemountRefind() {
        // Absolute offsets claim "needle" at wrong places (spaces diverge).
        let mounted = "xxx needle yyy needle zzz"
        let space = EditWindowCoordinateSpace(
            mountedAbsoluteStart: 1_000,
            mountedAbsoluteLength: (mounted as NSString).length
        )
        let matches = [
            DocumentFindMatch(segments: [DocumentFindSegment(location: 1_000, length: 6)]),
            DocumentFindMatch(segments: [DocumentFindSegment(location: 1_010, length: 6)]),
        ]
        let remountHits = [
            DocumentFindMatch(segments: [DocumentFindSegment(location: 4, length: 6)]),
            DocumentFindMatch(segments: [DocumentFindSegment(location: 15, length: 6)]),
        ]
        var findCalls = 0
        let plan = DocumentFindRevealMapping.resolveMountedPaint(
            absoluteMatches: matches,
            activeIndex: 1,
            query: "needle",
            caseSensitive: false,
            mountedText: mounted,
            coordinateSpace: space,
            findInMounted: { text, query, _ in
                findCalls += 1
                #expect(text == mounted)
                #expect(query == "needle")
                return remountHits
            }
        )
        #expect(findCalls == 1)
        #expect(plan?.strategy == .remountRefind)
        #expect(plan?.arithmeticMismatchedQuery == true)
        #expect(plan?.mountedActiveIndex == 1)
        #expect(plan?.ranges == [NSRange(location: 15, length: 6)])
    }

    @Test("EditWindowCoordinateSpace maps absolute UTF-16 to local offsets")
    func coordinateSpaceAbsoluteToLocal() {
        let space = EditWindowCoordinateSpace(
            mountedAbsoluteStart: 1_000,
            mountedAbsoluteLength: 50
        )
        #expect(space.localOffset(fromAbsolute: 1_010) == 10)
        #expect(space.localOffset(fromAbsolute: 999) == nil)
        #expect(space.localOffset(fromAbsolute: 1_050) == 50)
        #expect(space.localOffset(fromAbsolute: 1_051) == nil)
        #expect(space.absoluteOffset(fromLocal: 10) == 1_010)
        #expect(
            space.localRange(forAbsolute: NSRange(location: 1_010, length: 4))
                == NSRange(location: 10, length: 4)
        )
    }

    @Test("WindowFocusApplyPolicy prefers eager sync when text view exists")
    func windowFocusApplyPolicyEagerWhenAttached() {
        #expect(WindowFocusApplyPolicy.remountAction(hasTextView: true) == .syncAndApply)
        #expect(WindowFocusApplyPolicy.remountAction(hasTextView: false) == .waitForExternalApply)
        #expect(
            WindowFocusApplyPolicy.isBufferSynced(
                textViewText: "abc",
                expectedDisplayText: "abc"
            )
        )
        #expect(
            !WindowFocusApplyPolicy.isBufferSynced(
                textViewText: "old",
                expectedDisplayText: "new"
            )
        )
    }

    @Test("prepareWindowFocus remount stamps pending epoch matching bump")
    @MainActor
    func prepareWindowFocusRemountStampsPending() throws {
        // Build a long multi-segment doc so the edit window activates and focus can remount.
        var chapters: [String] = []
        for i in 0 ..< 12 {
            let body = String(repeating: "chapter\(i) needle word ", count: 2_000)
            chapters.append("<!-- section:chapter title=\"C\(i)\" -->\n\n\(body)")
        }
        let full = chapters.joined(separator: "\n\n")
        #expect((full as NSString).length > DocumentEditWindowPolicy.activationThresholdUTF16)

        let controller = DocumentEditorController()
        controller.bindMarkdown(full)
        #expect(controller.editWindow != nil)

        let mountedBefore = try #require(controller.editWindow?.mountedAbsoluteRange)
        // Absolute offset near the end of the document — outside the initial mount.
        let targetAbs = max(0, (full as NSString).length - 200)
        #expect(targetAbs >= NSMaxRange(mountedBefore), "test setup: target must be outside initial mount")

        let prep = controller.prepareWindowFocus(
            .absoluteUTF16(location: targetAbs, length: 6),
            reason: .find,
            findActiveIndex: 3
        )
        // UniFFI handle is reference-backed: must snapshot pre-focus mount or we falsely
        // return `.ready` and paint against a stale UITextView (see device logs: resolvePaint abort).
        guard case .remountPending(let epoch, let localHint)? = prep else {
            Issue.record(
                "expected remountPending after out-of-window focus, got \(String(describing: prep)) mountedBefore=\(mountedBefore) mountedAfter=\(String(describing: controller.editWindow?.mountedAbsoluteRange))"
            )
            return
        }
        #expect(epoch == controller.externalMarkdownEpoch)
        #expect(controller.pendingWindowFocus?.epoch == epoch)
        #expect(controller.pendingWindowFocus?.reason == .find)
        #expect(controller.pendingWindowFocus?.findActiveIndex == 3)
        #expect(localHint.length == 6)
        #expect(controller.localOffset(fromAbsolute: targetAbs) != nil)
        #expect(controller.editWindow?.mountedAbsoluteRange != mountedBefore)
    }

    private func waitUntilSearchComplete(
        _ controller: DocumentFindController,
        maxIterations: Int = 100
    ) async {
        for _ in 0 ..< maxIterations {
            if controller.isSearchComplete, !controller.isSearching { return }
            await Task.yield()
            try? await Task.sleep(nanoseconds: 20_000_000)
        }
    }
}
