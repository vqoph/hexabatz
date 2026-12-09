import Foundation

/// Keeps the caret out of chapter marker lines — chips are static; rename via the pencil only.
enum ChapterMarkerSelection {
    static func isInsideChapterMarker(_ range: NSRange, in text: String) -> Bool {
        let ns = text as NSString
        guard ns.length > 0 else { return false }
        // End-of-document caret (location == length) is not inside marker content.
        if range.location >= ns.length { return false }
        let start = min(max(0, range.location), ns.length - 1)
        let end = range.length == 0
            ? start
            : min(max(range.location, range.location + range.length - 1), ns.length - 1)
        let startLine = ns.paragraphRange(for: NSRange(location: start, length: 0))
        if isChapterMarkerParagraph(ns.substring(with: startLine)) {
            return true
        }
        if end != start {
            let endLine = ns.paragraphRange(for: NSRange(location: end, length: 0))
            return isChapterMarkerParagraph(ns.substring(with: endLine))
        }
        return false
    }

    /// Caret placed just after the chapter marker line (start of the next block).
    static func caretAfterChapterMarker(containing location: Int, in text: String) -> Int {
        let ns = text as NSString
        let clamped = min(max(0, location), ns.length)
        let anchor = ns.length > 0 ? min(clamped, ns.length - 1) : 0
        let para = ns.paragraphRange(for: NSRange(location: anchor, length: 0))
        return min(para.upperBound, ns.length)
    }

    /// Caret placed at the start of the chapter marker line.
    static func caretBeforeChapterMarker(containing location: Int, in text: String) -> Int {
        let ns = text as NSString
        let clamped = min(max(0, location), ns.length)
        let anchor = ns.length > 0 ? min(clamped, ns.length - 1) : 0
        let para = ns.paragraphRange(for: NSRange(location: anchor, length: 0))
        return para.location
    }

    static func adjustedSelection(_ range: NSRange, in text: String) -> NSRange? {
        guard isInsideChapterMarker(range, in: text) else { return nil }
        let anchor = range.length == 0 ? range.location : range.location + range.length - 1
        let after = caretAfterChapterMarker(containing: anchor, in: text)
        return NSRange(location: after, length: 0)
    }

    private static func isChapterMarkerParagraph(_ line: String) -> Bool {
        ChapterMarkerMarkdown.isChapterMarkerLine(
            line.trimmingCharacters(in: .whitespacesAndNewlines)
        )
    }
}
