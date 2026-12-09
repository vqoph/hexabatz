import Foundation

// Inline wrap toggles (bold / italic / strikethrough / sup / sub / Pandoc spans).
// Every inline command funnels through `toggleDelimited`.
extension MarkdownFormatting {
    /// Symmetric marker wrap (`**` bold, `*` italic): `marker + body + marker`.
    ///
    /// Internal (not private) because `apply` in `MarkdownFormatting.swift` dispatches here.
    static func toggleWrap(
        text: String,
        selectedRange: NSRange,
        marker: String
    ) -> (newText: String, newSelectedRange: NSRange) {
        toggleDelimited(
            text: text,
            selectedRange: selectedRange,
            open: marker,
            close: marker,
            emit: { marker + $0 + marker }
        )
    }

    /// Single toggle for every delimited inline format.
    ///
    /// - Non-empty selection already surrounded by exactly `open` / `close` (and accepted by
    ///   `isWrapped`): deletes both delimiters and keeps the body selected.
    /// - Selection that *includes* the delimiters (`**body**` selected) peels them and unwraps.
    /// - Selection that only includes a trailing/leading delimiter (`body**`) peels the partial
    ///   marker first so a second Bold cannot produce `**body****`.
    /// - Otherwise: replaces the selection with `emit(body)` and selects the body.
    /// - Empty selection: always inserts `emit("")` with the caret between the delimiters
    ///   (never unwraps).
    ///
    /// `isWrapped` is an extra veto run only when both delimiters were found: it receives the
    /// full text and the ranges of the opening / closing delimiters, and returns `false` when
    /// those delimiters belong to a different construct (e.g. subscript `~` inside `~~`).
    ///
    /// Internal (not private) because `apply` in `MarkdownFormatting.swift` dispatches here.
    static func toggleDelimited(
        text: String,
        selectedRange: NSRange,
        open: String,
        close: String,
        emit: (String) -> String,
        isWrapped: (_ text: NSString, _ openRange: NSRange, _ closeRange: NSRange) -> Bool = { _, _, _ in true }
    ) -> (newText: String, newSelectedRange: NSRange) {
        let ns = text as NSString
        let openLen = (open as NSString).length
        let closeLen = (close as NSString).length
        var range = clamped(selectedRange, in: text)

        if range.length > 0 {
            // Peel delimiters that were accidentally included in the selection (common when
            // zero-width-collapsed markers still participate in hit-testing / word selection).
            range = peelInclusiveDelimiters(in: ns, range: range, open: open, close: close)
        }

        guard range.length > 0 else {
            return insertEmitted(
                text: text,
                selectedRange: range,
                emit: emit,
                openMarkerLength: openLen
            )
        }

        let openRange = NSRange(location: range.location - openLen, length: openLen)
        let closeRange = NSRange(location: range.location + range.length, length: closeLen)

        if matches(open, at: openRange, in: ns),
           matches(close, at: closeRange, in: ns),
           isWrapped(ns, openRange, closeRange)
        {
            let mutable = NSMutableString(string: text)
            mutable.deleteCharacters(in: closeRange)
            mutable.deleteCharacters(in: openRange)
            let newText = mutable as String
            return (
                newText,
                clamped(NSRange(location: range.location - openLen, length: range.length), in: newText)
            )
        }

        let snippet = emit(ns.substring(with: range))
        let newText = ns.replacingCharacters(in: range, with: snippet)
        return (
            newText,
            clamped(NSRange(location: range.location + openLen, length: range.length), in: newText)
        )
    }

    /// Shrinks `range` when the selection itself starts with `open` and/or ends with `close`,
    /// so toggle sees the body the way toolbar UX intends.
    private static func peelInclusiveDelimiters(
        in ns: NSString,
        range: NSRange,
        open: String,
        close: String
    ) -> NSRange {
        let openLen = (open as NSString).length
        let closeLen = (close as NSString).length
        var start = range.location
        var end = range.location + range.length

        let startsWithOpen = openLen > 0
            && end - start >= openLen
            && ns.substring(with: NSRange(location: start, length: openLen)) == open
        let endsWithClose = closeLen > 0
            && end - start >= closeLen
            && ns.substring(with: NSRange(location: end - closeLen, length: closeLen)) == close

        // Full `open + body + close` selected → peel both sides.
        if startsWithOpen, endsWithClose, end - start >= openLen + closeLen {
            start += openLen
            end -= closeLen
            return NSRange(location: start, length: max(0, end - start))
        }

        // Trailing close only (e.g. selected `tru test**` while caret swallowed collapsed `**`).
        if endsWithClose, end - start >= closeLen {
            end -= closeLen
        }
        // Leading open only.
        if startsWithOpen, end - start >= openLen {
            let stillStarts = ns.substring(with: NSRange(location: start, length: openLen)) == open
            if stillStarts {
                start += openLen
            }
        }

        return NSRange(location: start, length: max(0, end - start))
    }

    /// Subscript `~text~` must not unwrap when its tildes are really half of `~~text~~`.
    /// Used as the `isWrapped` veto for `.subscript`.
    static func isLoneTildePair(in ns: NSString, openRange: NSRange, closeRange: NSRange) -> Bool {
        let beforeExtendsStrike = openRange.location > 0
            && ns.substring(with: NSRange(location: openRange.location - 1, length: 1)) == "~"
        let afterExtendsStrike = closeRange.location + 1 < ns.length
            && ns.substring(with: NSRange(location: closeRange.location + 1, length: 1)) == "~"
        return !beforeExtendsStrike && !afterExtendsStrike
    }

    /// `true` when `ns` contains `marker` exactly at `range` (bounds-checked).
    private static func matches(_ marker: String, at range: NSRange, in ns: NSString) -> Bool {
        range.location >= 0
            && range.location + range.length <= ns.length
            && ns.substring(with: range) == marker
    }
}
