import Foundation

struct DocumentFindSegment: Codable, Equatable, Sendable {
    let location: Int
    let length: Int
}

struct DocumentFindMatch: Codable, Equatable, Sendable {
    let segments: [DocumentFindSegment]
}

/// Which markdown slice UniFFI find scanned / is scanning.
enum DocumentFindScanScope: String, Equatable, Sendable {
    /// Mounted edit-window buffer only (long docs). Matches remapped to absolute UTF-16.
    case mounted
    /// Entire document (short docs / no edit window).
    case full
    /// Progressive full-document segment scan (dual-phase long docs).
    case fullProgressive
}

/// Snapshot of markdown + coordinate mapping for one find/replace scan.
struct DocumentFindScanSource {
    let markdown: String
    let scope: DocumentFindScanScope
    /// Maps a UTF-16 offset in `markdown` to absolute document UTF-16.
    let absoluteOffsetFromLocal: (Int) -> Int

    static func fullDocument(_ markdown: String) -> DocumentFindScanSource {
        DocumentFindScanSource(
            markdown: markdown,
            scope: .full,
            absoluteOffsetFromLocal: { $0 }
        )
    }

    static func mounted(
        markdown: String,
        absoluteOffsetFromLocal: @escaping (Int) -> Int
    ) -> DocumentFindScanSource {
        DocumentFindScanSource(
            markdown: markdown,
            scope: .mounted,
            absoluteOffsetFromLocal: absoluteOffsetFromLocal
        )
    }

    func remappedMatches(_ matches: [DocumentFindMatch]) -> [DocumentFindMatch] {
        guard scope == .mounted else { return matches }
        return matches.map { match in
            DocumentFindMatch(
                segments: match.segments.map { segment in
                    DocumentFindSegment(
                        location: absoluteOffsetFromLocal(segment.location),
                        length: segment.length
                    )
                }
            )
        }
    }
}

/// Maps absolute (full-document) find matches onto the mounted UITextView buffer.
enum DocumentFindRevealMapping {
    /// Convert an absolute UTF-16 segment to a local `NSRange` in the mounted slice.
    /// Returns `nil` when the start offset is outside the current window.
    static func localRange(
        forAbsolute absolute: NSRange,
        localOffsetFromAbsolute: (Int) -> Int?
    ) -> NSRange? {
        guard let localStart = localOffsetFromAbsolute(absolute.location) else { return nil }
        let localEnd = localOffsetFromAbsolute(NSMaxRange(absolute))
            ?? (localStart + absolute.length)
        return NSRange(location: localStart, length: max(0, localEnd - localStart))
    }

    /// Result of resolving an absolute active match onto the live mounted buffer
    /// (web `buildVisualHighlightMeta` paradigm: re-find in mounted text, map by in-window order).
    struct MountedPaintPlan: Equatable {
        /// Local UTF-16 ranges to paint (all segments of the active mounted hit).
        let ranges: [NSRange]
        /// Index into re-found mounted matches chosen for the active absolute match.
        let mountedActiveIndex: Int
        /// How the plan was derived (for logs).
        let strategy: Strategy
        /// True when absolute→local substring failed the query check before remount re-find.
        let arithmeticMismatchedQuery: Bool

        enum Strategy: String, Equatable {
            /// Absolute→local subtraction matched the query substring on a single segment.
            case absoluteLocal
            /// Re-found in mounted buffer; active chosen by in-window identity order.
            case remountRefind
        }
    }

    /// Resolve paint ranges for the active absolute match against the **live** mounted string.
    ///
    /// Mirrors web `buildVisualHighlightMeta`: state keeps markdown-absolute matches; paint uses
    /// matches re-found in the buffer actually shown in the text view, selecting the active hit
    /// by in-window order (not blind absolute−mountedStart arithmetic when spaces diverge).
    static func resolveMountedPaint(
        absoluteMatches: [DocumentFindMatch],
        activeIndex: Int,
        query: String,
        caseSensitive: Bool,
        mountedText: String,
        coordinateSpace: EditWindowCoordinateSpace,
        findInMounted: (String, String, Bool) -> [DocumentFindMatch]
    ) -> MountedPaintPlan? {
        guard !absoluteMatches.isEmpty,
              absoluteMatches.indices.contains(activeIndex),
              DocumentFindModels.isFindQueryActionable(query)
        else { return nil }

        let mountedAbsoluteStart = coordinateSpace.mountedAbsoluteStart
        let mountedEnd = coordinateSpace.mountedEnd
        let absInWindow = absoluteMatches.filter { match in
            guard let loc = match.segments.first?.location else { return false }
            return loc >= mountedAbsoluteStart && loc < mountedEnd
        }

        let active = absoluteMatches[activeIndex]
        let activeId = DocumentFindModels.matchIdentity(active)

        var arithmeticMismatched = false

        // Fast path: single-segment absolute→local when the live buffer still matches wire markdown.
        if active.segments.count == 1, let first = active.segments.first {
            let absolute = NSRange(location: first.location, length: first.length)
            if let local = coordinateSpace.localRange(forAbsolute: absolute) {
                let ns = mountedText as NSString
                if local.location >= 0, NSMaxRange(local) <= ns.length {
                    let actual = ns.substring(with: local)
                    let matchesQuery = caseSensitive
                        ? actual == query
                        : actual.lowercased() == query.lowercased()
                    if matchesQuery {
                        let order = absInWindow.firstIndex {
                            DocumentFindModels.matchIdentity($0) == activeId
                        } ?? 0
                        return MountedPaintPlan(
                            ranges: [local],
                            mountedActiveIndex: order,
                            strategy: .absoluteLocal,
                            arithmeticMismatchedQuery: false
                        )
                    }
                    arithmeticMismatched = true
                } else {
                    arithmeticMismatched = true
                }
            }
        }

        let mountedMatches = findInMounted(mountedText, query, caseSensitive)
        guard !mountedMatches.isEmpty else { return nil }

        var mountedActive = 0
        if let activeId {
            let order = absInWindow.firstIndex {
                DocumentFindModels.matchIdentity($0) == activeId
            }
            if let order {
                mountedActive = order
            }
        }
        mountedActive = min(mountedActive, mountedMatches.count - 1)

        let chosen = mountedMatches[mountedActive]
        let ranges = chosen.segments.compactMap { segment -> NSRange? in
            let range = NSRange(location: segment.location, length: segment.length)
            let ns = mountedText as NSString
            guard range.location >= 0, NSMaxRange(range) <= ns.length else { return nil }
            return range
        }
        guard !ranges.isEmpty else { return nil }

        return MountedPaintPlan(
            ranges: ranges,
            mountedActiveIndex: mountedActive,
            strategy: .remountRefind,
            arithmeticMismatchedQuery: arithmeticMismatched
        )
    }
}

enum DocumentFindModels {
    /// Soft cap — must stay aligned with core `MAX_FIND_MATCHES`.
    static let maxFindMatches = 10_000
    /**
     * Minimum trimmed query length before find scans.
     * Shorter queries behave like empty (no scan, clear matches). Must stay aligned with web.
     */
    static let minFindQueryLength = 3
    /// UTF-16 overlap between adjacent progressive chunks to catch boundary straddles.
    static let progressiveOverlapUTF16 = 1024

    /// True when trimmed query is long enough to run find (`count >= minFindQueryLength`).
    static func isFindQueryActionable(_ query: String) -> Bool {
        query.trimmingCharacters(in: .whitespacesAndNewlines).count >= minFindQueryLength
    }

    /// True when the soft match cap is saturated — UI should show “more than N”, not N.
    static func isFindMatchCapReached(_ matchCount: Int) -> Bool {
        matchCount >= maxFindMatches
    }

    /// Counter total: raw count, or `more than {maxFindMatches}` when capped.
    static func formatMatchTotal(_ matchCount: Int) -> String {
        if isFindMatchCapReached(matchCount) {
            return "more than \(maxFindMatches)"
        }
        return "\(matchCount)"
    }

    static func decodeMatches(from json: String) -> [DocumentFindMatch] {
        guard let data = json.data(using: .utf8) else { return [] }
        return (try? JSONDecoder().decode([DocumentFindMatch].self, from: data)) ?? []
    }

    /// Stable identity for deduping overlap hits (first markdown segment).
    static func matchIdentity(_ match: DocumentFindMatch) -> String? {
        guard let first = match.segments.first else { return nil }
        return "\(first.location):\(first.length)"
    }

    /// Append `incoming` into `existing`, skipping duplicates, capping, then sorting by absolute offset.
    static func mergeMatches(
        existing: [DocumentFindMatch],
        incoming: [DocumentFindMatch],
        cap: Int = maxFindMatches
    ) -> [DocumentFindMatch] {
        var seen = Set(existing.compactMap(matchIdentity))
        var result = existing
        for match in incoming {
            guard result.count < cap else { break }
            guard let id = matchIdentity(match), !seen.contains(id) else { continue }
            seen.insert(id)
            result.append(match)
        }
        return sortedByAbsoluteOffset(result)
    }

    /// Stable order for the find counter / replace indices (first segment UTF-16 location).
    static func sortedByAbsoluteOffset(_ matches: [DocumentFindMatch]) -> [DocumentFindMatch] {
        matches.sorted {
            let lhs = $0.segments.first?.location ?? 0
            let rhs = $1.segments.first?.location ?? 0
            if lhs != rhs { return lhs < rhs }
            let lhsLen = $0.segments.first?.length ?? 0
            let rhsLen = $1.segments.first?.length ?? 0
            return lhsLen < rhsLen
        }
    }

    /// Expand a segment range forward by `overlap` without exceeding `documentUTF16Length`.
    static func rangeWithOverlap(
        segment: NSRange,
        overlap: Int = progressiveOverlapUTF16,
        documentUTF16Length: Int
    ) -> NSRange {
        let location = max(0, segment.location)
        let end = min(documentUTF16Length, segment.location + segment.length + max(0, overlap))
        return NSRange(location: location, length: max(0, end - location))
    }
}
