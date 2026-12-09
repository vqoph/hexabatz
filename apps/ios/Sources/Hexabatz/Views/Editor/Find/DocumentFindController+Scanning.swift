import Foundation
import Observation

extension DocumentFindController {
    /// Debounced refresh for query / case-sensitive typing (dual-phase from keystroke).
    func scheduleRefreshMatches() {
        scheduleRefreshMatches(
            mountedDebounceNanoseconds: Self.mountedDebounceNanoseconds,
            fullDebounceNanoseconds: Self.fullDebounceNanoseconds
        )
    }

    /// Immediate async refresh (open find, replace). Still runs dual-phase when needed.
    func refreshMatches() {
        scheduleRefreshMatches(
            mountedDebounceNanoseconds: 0,
            fullDebounceNanoseconds: Self.fullDebounceNanoseconds
        )
    }

    func scheduleRefreshMatches(
        mountedDebounceNanoseconds: UInt64,
        fullDebounceNanoseconds: UInt64
    ) {
        refreshTask?.cancel()
        refreshGeneration &+= 1
        let generation = refreshGeneration

        let trimmed = query.trimmingCharacters(in: .whitespacesAndNewlines)
        guard DocumentFindModels.isFindQueryActionable(query) else {
            isSearching = false
            isSearchComplete = true
            matches = []
            activeIndex = 0
            onClearHighlights?()
            return
        }

        isSearching = true
        isSearchComplete = false
        matches = []
        activeIndex = 0
        onClearHighlights?()
        // Peek so the bar can show the correct phase label during debounce.
        let peekSource = scanSourceProvider()
        scanScope = peekSource.scope

        let mountedDebounceMs = Int(mountedDebounceNanoseconds / 1_000_000)
        let fullDebounceMs = Int(fullDebounceNanoseconds / 1_000_000)
        EditorPerformanceLog.info(
            "findSchedule queryLen=\(trimmed.count) gen=\(generation) mountedDebounceMs=\(mountedDebounceMs) fullDebounceMs=\(fullDebounceMs)"
        )

        refreshTask = Task { @MainActor in
            let scheduleStart = ContinuousClock.now

            if mountedDebounceNanoseconds > 0 {
                try? await Task.sleep(nanoseconds: mountedDebounceNanoseconds)
            }
            guard !Task.isCancelled, generation == self.refreshGeneration else { return }

            let source = self.scanSourceProvider()
            let querySnapshot = self.query
            let caseSensitiveSnapshot = self.caseSensitive
            self.scanScope = source.scope
            let utf16Len = (source.markdown as NSString).length
            EditorPerformanceLog.info(
                "findDebounced phase=mounted scope=\(source.scope.rawValue) utf16=\(utf16Len) caseSensitive=\(caseSensitiveSnapshot) gen=\(generation)"
            )

            let scanStart = ContinuousClock.now
            let localMatches = await Self.scanVisibleMatches(
                markdown: source.markdown,
                query: querySnapshot,
                caseSensitive: caseSensitiveSnapshot
            )
            let mountedAbs = source.remappedMatches(localMatches)
            let scanMs = EditorPerformanceLog.elapsedMilliseconds(since: scanStart)
            EditorPerformanceLog.info(
                "findScan phase=mounted scope=\(source.scope.rawValue) \(scanMs)ms matches=\(mountedAbs.count) gen=\(generation)"
            )

            guard !Task.isCancelled, generation == self.refreshGeneration else { return }

            self.applyMergedMatches(mountedAbs, revealIfFirstNonEmpty: true)

            let fullMarkdown = self.fullMarkdownProvider()
            let shouldFull = Self.shouldRunFullProgressive(
                mountedSource: source,
                fullMarkdown: fullMarkdown,
                mountedMatchCount: mountedAbs.count
            )

            if !shouldFull {
                self.isSearching = false
                self.isSearchComplete = true
                if self.matches.isEmpty {
                    self.onClearHighlights?()
                }
                return
            }

            // Wait until the long debounce from keystroke before progressive full.
            let elapsedNs = Self.elapsedNanoseconds(since: scheduleStart)
            if elapsedNs < fullDebounceNanoseconds {
                try? await Task.sleep(nanoseconds: fullDebounceNanoseconds - elapsedNs)
            }
            guard !Task.isCancelled, generation == self.refreshGeneration else { return }

            await self.runFullProgressiveScan(
                generation: generation,
                markdown: fullMarkdown,
                query: querySnapshot,
                caseSensitive: caseSensitiveSnapshot,
                seedMatches: self.matches
            )
        }
    }

    func runFullProgressiveScan(
        generation: UInt64,
        markdown: String,
        query: String,
        caseSensitive: Bool,
        seedMatches: [DocumentFindMatch]
    ) async {
        scanScope = .fullProgressive
        let docUTF16 = (markdown as NSString).length
        let segments = DocumentSegmentIndex.build(from: markdown).ranges
        let chunkCount = max(1, segments.count)

        EditorPerformanceLog.info(
            "findSchedule phase=full queryLen=\(query.count) chunks=\(chunkCount) utf16=\(docUTF16) gen=\(generation)"
        )

        var accumulated = seedMatches
        var revealedFirst = !seedMatches.isEmpty
        let scanStart = ContinuousClock.now

        for (index, segment) in segments.enumerated() {
            guard !Task.isCancelled, generation == refreshGeneration else { return }
            if accumulated.count >= DocumentFindModels.maxFindMatches { break }

            let range = DocumentFindModels.rangeWithOverlap(
                segment: segment,
                documentUTF16Length: docUTF16
            )
            let chunkMatches = await Self.scanVisibleMatchesInRange(
                markdown: markdown,
                query: query,
                caseSensitive: caseSensitive,
                range: range
            )
            accumulated = DocumentFindModels.mergeMatches(
                existing: accumulated,
                incoming: chunkMatches
            )

            let chunkMs = EditorPerformanceLog.elapsedMilliseconds(since: scanStart)
            EditorPerformanceLog.info(
                "findScan phase=full chunk=\(index + 1)/\(chunkCount) \(chunkMs)ms matches=\(accumulated.count) gen=\(generation)"
            )

            applyMergedMatches(accumulated, revealIfFirstNonEmpty: !revealedFirst)
            if !matches.isEmpty {
                revealedFirst = true
            }

            await Task.yield()
        }

        guard !Task.isCancelled, generation == refreshGeneration else { return }
        isSearching = false
        isSearchComplete = true
        if matches.isEmpty {
            onClearHighlights?()
        } else if !revealedFirst {
            revealActiveMatch()
        }
    }

    /// Merge into `matches`, preserve active identity when possible, optionally reveal first hit.
    func applyMergedMatches(
        _ next: [DocumentFindMatch],
        revealIfFirstNonEmpty: Bool
    ) {
        let hadMatches = !matches.isEmpty
        let previousActive = matches[safe: activeIndex]
        let sorted = DocumentFindModels.sortedByAbsoluteOffset(next)
        matches = sorted
        if let previousActive, let idx = sorted.firstIndex(of: previousActive) {
            activeIndex = idx
        } else if sorted.isEmpty {
            activeIndex = 0
        } else {
            activeIndex = min(activeIndex, sorted.count - 1)
        }

        // Reveal only on the first non-empty hit of the generation (avoid yanking while navigating).
        if revealIfFirstNonEmpty, !hadMatches, !sorted.isEmpty {
            revealActiveMatch()
        }
    }

    /// Full progressive only when edit-window mounted scan cannot cover the whole doc.
    static func shouldRunFullProgressive(
        mountedSource: DocumentFindScanSource,
        fullMarkdown: String,
        mountedMatchCount: Int
    ) -> Bool {
        guard mountedSource.scope == .mounted else { return false }
        if mountedMatchCount >= DocumentFindModels.maxFindMatches { return false }

        let segments = DocumentSegmentIndex.build(from: fullMarkdown)
        guard segments.count > 1 else { return false }

        let fullLen = (fullMarkdown as NSString).length
        let mountedLen = (mountedSource.markdown as NSString).length
        if mountedLen >= fullLen, fullLen > 0 { return false }

        return true
    }

    static func elapsedNanoseconds(since start: ContinuousClock.Instant) -> UInt64 {
        let elapsed = start.duration(to: ContinuousClock.now)
        let seconds = UInt64(max(0, elapsed.components.seconds))
        let attoseconds = UInt64(max(0, elapsed.components.attoseconds))
        return seconds &* 1_000_000_000 &+ attoseconds / 1_000_000_000
    }

    /// UniFFI find on a background executor. Inputs are value snapshots (Sendable).
    /// Serialized so rapid typing cannot stack multiple full UniFFI scans (CPU freeze).
    nonisolated static func scanVisibleMatches(
        markdown: String,
        query: String,
        caseSensitive: Bool
    ) async -> [DocumentFindMatch] {
        await DocumentFindScanGate.shared.find(
            markdown: markdown,
            query: query,
            caseSensitive: caseSensitive
        )
    }

    nonisolated static func scanVisibleMatchesInRange(
        markdown: String,
        query: String,
        caseSensitive: Bool,
        range: NSRange
    ) async -> [DocumentFindMatch] {
        await DocumentFindScanGate.shared.findInRange(
            markdown: markdown,
            query: query,
            caseSensitive: caseSensitive,
            range: range
        )
    }

    func revealActiveMatch() {
        guard let match = matches[safe: activeIndex] else {
            DocumentFindLog.event("revealActiveMatch abort=noMatch activeIndex=\(activeIndex)")
            onClearHighlights?()
            return
        }
        let abs = match.segments.first.map { "\($0.location)+\($0.length)" } ?? "nil"
        DocumentFindLog.event(
            "revealActiveMatch activeIndex=\(activeIndex)/\(matches.count) abs=\(abs)"
        )
        onRevealMatch?(match)
    }
}

/// One UniFFI find at a time — overlapping keystroke scans must not run in parallel.
private actor DocumentFindScanGate {
    static let shared = DocumentFindScanGate()

    func find(markdown: String, query: String, caseSensitive: Bool) -> [DocumentFindMatch] {
        HexabatzCoreBridge.findVisibleText(
            markdown: markdown,
            query: query,
            caseSensitive: caseSensitive
        )
    }

    func findInRange(
        markdown: String,
        query: String,
        caseSensitive: Bool,
        range: NSRange
    ) -> [DocumentFindMatch] {
        HexabatzCoreBridge.findVisibleTextInRange(
            markdown: markdown,
            query: query,
            caseSensitive: caseSensitive,
            range: range
        )
    }
}

private extension Array {
    subscript(safe index: Int) -> Element? {
        indices.contains(index) ? self[index] : nil
    }
}
