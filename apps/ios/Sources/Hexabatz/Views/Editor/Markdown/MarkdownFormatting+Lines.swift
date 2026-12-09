import Foundation
import HexabatzCore

// Line-oriented toggles (heading / bullet / ordered / blockquote / dialogue) and the line
// helpers they share. Line helpers stay `private` to this file; only the toggles are internal
// because `apply` in `MarkdownFormatting.swift` dispatches to them.
extension MarkdownFormatting {
    // MARK: - Heading

    private static let headingPrefixPattern = try! NSRegularExpression(pattern: #"^#{1,3}[ \t]+"#)

    /// Strips any existing leading `#{1,3}\s+` on each selected line, then prepends the
    /// heading prefix for `level` (or nothing for `nil`/paragraph). If every selected line
    /// already has exactly that heading level, toggles them off (reverts to paragraph).
    static func toggleHeading(
        text: String,
        selectedRange: NSRange,
        level: Int?
    ) -> (newText: String, newSelectedRange: NSRange) {
        let range = clamped(selectedRange, in: text)
        let lines = selectedLines(in: text, selectedRange: range)
        guard !lines.isEmpty else { return (text, range) }

        let existingLevels: [Int?] = lines.map { line in
            let contentNS = line.content as NSString
            let contentRange = NSRange(location: 0, length: contentNS.length)
            guard let match = headingPrefixPattern.firstMatch(in: line.content, range: contentRange) else {
                return nil
            }
            return contentNS.substring(with: match.range).trimmingCharacters(in: .whitespaces).count
        }
        let allMatchTarget = existingLevels.allSatisfy { $0 == level }
        let targetLevel = allMatchTarget ? nil : level

        let prefix: String
        if let targetLevel, (1 ... 3).contains(targetLevel) {
            prefix = String(repeating: "#", count: targetLevel) + " "
        } else {
            prefix = ""
        }

        return rewriteSelectedLines(
            text: text,
            selectedRange: range,
            lines: lines
        ) { line in
            let contentNS = line.content as NSString
            let contentRange = NSRange(location: 0, length: contentNS.length)
            let match = headingPrefixPattern.firstMatch(in: line.content, range: contentRange)
            let removedLength = match?.range.length ?? 0
            let strippedContent: String
            if match != nil, removedLength <= contentNS.length {
                strippedContent = contentNS.substring(from: removedLength)
            } else {
                strippedContent = line.content
            }
            return prefix + strippedContent
        }
    }

    // MARK: - Line-prefix toggle (bullet / ordered / blockquote)

    /// Toggles a leading `prefix` (`- `, `1. `, `> `) on every line covered by the selection
    /// (matches web TipTap multi-line block ops). If all selected lines already have the
    /// prefix, removes it; otherwise adds it to lines that lack it.
    static func toggleLinePrefix(
        text: String,
        selectedRange: NSRange,
        prefix: String
    ) -> (newText: String, newSelectedRange: NSRange) {
        let range = clamped(selectedRange, in: text)
        let lines = selectedLines(in: text, selectedRange: range)
        guard !lines.isEmpty else { return (text, range) }

        let prefixLength = (prefix as NSString).length
        let allHavePrefix = lines.allSatisfy { line in
            let contentNS = line.content as NSString
            return contentNS.length >= prefixLength && contentNS.substring(to: prefixLength) == prefix
        }

        return rewriteSelectedLines(
            text: text,
            selectedRange: range,
            lines: lines
        ) { line in
            let contentNS = line.content as NSString
            let hasPrefix = contentNS.length >= prefixLength
                && contentNS.substring(to: prefixLength) == prefix
            if allHavePrefix {
                return hasPrefix ? contentNS.substring(from: prefixLength) : line.content
            }
            if hasPrefix {
                return line.content
            }
            return prefix + line.content
        }
    }

    // MARK: - Dialogue prefix (`— ` / `---` via UniFFI)

    /// Canonical em-dash prefix with trailing space (toolbar insert).
    private static let dialogueCanonicalPrefix = "— "

    /// Toggles a dialogue marker on selected lines. Detection / peel via
    /// `ffiIsDialogueLine` + `ffiStripDialoguePrefix`; insert uses canonical `— `.
    static func toggleDialoguePrefix(
        text: String,
        selectedRange: NSRange
    ) -> (newText: String, newSelectedRange: NSRange) {
        let range = clamped(selectedRange, in: text)
        let lines = selectedLines(in: text, selectedRange: range)
        guard !lines.isEmpty else { return (text, range) }

        let allHavePrefix = lines.allSatisfy { ffiIsDialogueLine(line: $0.content) }

        return rewriteSelectedLines(
            text: text,
            selectedRange: range,
            lines: lines
        ) { line in
            if allHavePrefix {
                return ffiStripDialoguePrefix(text: line.content)
            }
            if ffiIsDialogueLine(line: line.content) {
                return line.content
            }
            return dialogueCanonicalPrefix + line.content
        }
    }

    // MARK: - Line helpers

    private struct LineInfo {
        let fullRange: NSRange
        let content: String
        let terminator: String
    }

    /// All lines intersecting `selectedRange` (caret-only → single line). Always returns at
    /// least one line for an empty document or a caret on the empty trailing line after `\n`.
    private static func selectedLines(in text: String, selectedRange: NSRange) -> [LineInfo] {
        let ns = text as NSString
        let range = clamped(selectedRange, in: text)

        if ns.length == 0 {
            return [LineInfo(fullRange: NSRange(location: 0, length: 0), content: "", terminator: "")]
        }

        // Inclusive end index for line enumeration (caret-only uses location).
        // `getLineStart` allows location == length (empty last line after a trailing newline).
        let lastIndex = range.length == 0
            ? range.location
            : max(range.location, range.location + range.length - 1)
        let probe = min(max(0, lastIndex), ns.length)

        var lineStart = 0
        var lineEnd = 0
        var contentsEnd = 0
        let startProbe = min(range.location, ns.length)
        ns.getLineStart(
            &lineStart,
            end: &lineEnd,
            contentsEnd: &contentsEnd,
            for: NSRange(location: startProbe, length: 0)
        )

        var lines: [LineInfo] = []
        var cursor = lineStart
        while cursor <= probe {
            var start = 0
            var end = 0
            var contents = 0
            let at = min(cursor, ns.length)
            ns.getLineStart(&start, end: &end, contentsEnd: &contents, for: NSRange(location: at, length: 0))

            let contentLength = max(0, contents - start)
            let terminatorLength = max(0, end - contents)
            let fullRange = NSRange(location: start, length: max(0, end - start))
            let content = ns.substring(with: NSRange(location: start, length: contentLength))
            let terminator = ns.substring(with: NSRange(location: contents, length: terminatorLength))
            lines.append(LineInfo(fullRange: fullRange, content: content, terminator: terminator))

            if end > cursor {
                cursor = end
            } else {
                break
            }
            if terminator.isEmpty { break }
            if cursor > probe { break }
        }

        if lines.isEmpty {
            return [LineInfo(fullRange: NSRange(location: 0, length: 0), content: "", terminator: "")]
        }
        return lines
    }

    /// Rewrites `lines` (must be contiguous, top→bottom) and returns an updated selection
    /// spanning the rewritten block.
    private static func rewriteSelectedLines(
        text: String,
        selectedRange: NSRange,
        lines: [LineInfo],
        transform: (LineInfo) -> String
    ) -> (newText: String, newSelectedRange: NSRange) {
        guard let first = lines.first, let last = lines.last else {
            return (text, clamped(selectedRange, in: text))
        }
        let mutable = NSMutableString(string: text)
        let blockStart = first.fullRange.location
        let blockEnd = last.fullRange.location + last.fullRange.length
        guard blockStart >= 0, blockEnd >= blockStart, blockEnd <= mutable.length else {
            return (text, clamped(selectedRange, in: text))
        }
        let blockRange = NSRange(location: blockStart, length: blockEnd - blockStart)

        let rewritten = lines.map { line in
            transform(line) + line.terminator
        }.joined()

        mutable.replaceCharacters(in: blockRange, with: rewritten)
        let newText = mutable as String
        let newLength = (rewritten as NSString).length
        // Keep a selection over the rewritten lines (caret if original was caret-only).
        let newSelectedLength = selectedRange.length == 0
            ? 0
            : max(0, newLength - (last.terminator as NSString).length)
        return (
            newText,
            clamped(NSRange(location: blockStart, length: newSelectedLength), in: newText)
        )
    }
}
