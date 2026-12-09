import Foundation
import HexabatzCore

/// Pure markdown transforms for chapter marker lines (rename / move marker only).
/// Detect / rewrite / move via hexabatz-core; UTF-16 caret probes stay local.
enum ChapterMarkerMarkdown {
    enum MoveDirection {
        case up
        case down

        fileprivate var ffiValue: String {
            switch self {
            case .up: "up"
            case .down: "down"
            }
        }
    }

    /// Whether `line` is a canonical chapter HTML comment marker occupying the whole line.
    static func isChapterMarkerLine(_ line: String) -> Bool {
        return ffiIsChapterMarkerLine(line: line)
    }

    /// Replaces the title in a single chapter marker line; non-marker lines are returned unchanged.
    static func rewriteChapterMarkerTitle(in line: String, title: String) -> String {
        return ffiRewriteChapterMarkerTitle(line: line, title: title)
    }

    /// Extracts the chapter title from a marker line, or nil when `line` is not a marker.
    static func chapterTitle(from line: String) -> String? {
        return ffiChapterTitleFromLine(line: line)
    }

    /// True when `utf16Offset` sits on a chapter marker line (no line-number scan).
    /// Prefer this on hot paths (PageFlow remap over long documents).
    static func isChapterMarkerAt(utf16Offset: Int, in markdown: String) -> Bool {
        let ns = markdown as NSString
        guard ns.length > 0 else { return false }
        let probe = min(max(0, utf16Offset), ns.length)
        var lineStart = 0
        var lineEnd = 0
        var contentsEnd = 0
        ns.getLineStart(
            &lineStart,
            end: &lineEnd,
            contentsEnd: &contentsEnd,
            for: NSRange(location: probe, length: 0)
        )
        let contentLength = max(0, contentsEnd - lineStart)
        let line = ns.substring(with: NSRange(location: lineStart, length: contentLength))
        return isChapterMarkerLine(line)
    }

    /// 1-based line index when `caretLocation` (UTF-16) sits on a chapter marker line.
    static func chapterMarkerLine(at caretLocation: Int, in markdown: String) -> Int? {
        let ns = markdown as NSString
        let probe = min(max(0, caretLocation), ns.length)
        var lineStart = 0
        var lineEnd = 0
        var contentsEnd = 0
        ns.getLineStart(
            &lineStart,
            end: &lineEnd,
            contentsEnd: &contentsEnd,
            for: NSRange(location: probe, length: 0)
        )
        let contentLength = max(0, contentsEnd - lineStart)
        let line = ns.substring(with: NSRange(location: lineStart, length: contentLength))
        guard isChapterMarkerLine(line) else { return nil }
        // Count UTF-16 `\n` only — avoid Swift Character/grapheme iteration over the
        // whole prefix (O(n) grapheme walk was watchdog-killing on ~700k fixtures).
        var newlineCount = 0
        var index = 0
        while index < lineStart {
            if ns.character(at: index) == 10 { // \n
                newlineCount += 1
            }
            index += 1
        }
        return newlineCount + 1
    }

    /// Whether the chapter marker at `line` can move in `direction`.
    static func canMoveChapterMarker(
        in markdown: String,
        atLine line: Int,
        direction: MoveDirection
    ) -> Bool {
        return ffiCanMoveChapterMarker(
            markdown: markdown,
            line: UInt32(line),
            direction: direction.ffiValue
        )
    }

    /// Replaces the title on the chapter marker at `lineIndex1Based` (1-based).
    static func rewriteChapterMarkerTitle(
        in markdown: String,
        lineIndex1Based: Int,
        title: String
    ) -> String {
        return ffiRewriteChapterMarkerTitleAtLine(
            markdown: markdown,
            lineIndex1Based: UInt32(lineIndex1Based),
            title: title
        )
    }

    /// UI-facing alias for `rewriteChapterMarkerTitle(in:lineIndex1Based:title:)`.
    static func rewriteChapterMarkerTitle(
        in markdown: String,
        atLine line: Int,
        title: String
    ) -> String {
        rewriteChapterMarkerTitle(in: markdown, lineIndex1Based: line, title: title)
    }

    /// Relocates only the chapter marker line at `lineIndex1Based`.
    static func moveChapterMarkerLine(
        markdown: String,
        lineIndex1Based: Int,
        direction: MoveDirection
    ) -> String {
        return ffiMoveChapterMarkerLine(
            markdown: markdown,
            line: UInt32(lineIndex1Based),
            direction: direction.ffiValue
        )
    }

    /// Moves the marker at `lineIndex1Based` by `steps` blank-line blocks (negative = up).
    static func moveChapterMarkerLine(
        markdown: String,
        lineIndex1Based: Int,
        steps: Int
    ) -> String {
        return ffiMoveChapterMarkerLineBySteps(
            markdown: markdown,
            line: UInt32(lineIndex1Based),
            steps: Int32(steps)
        )
    }

    /// UI-facing alias for `moveChapterMarkerLine(markdown:lineIndex1Based:direction:)`.
    static func moveChapterMarkerLine(
        in markdown: String,
        atLine line: Int,
        direction: MoveDirection
    ) -> String {
        moveChapterMarkerLine(markdown: markdown, lineIndex1Based: line, direction: direction)
    }
}
