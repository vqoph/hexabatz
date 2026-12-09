import Foundation
import HexabatzCore

/// Pure-Foundation text mutations for the format toolbar (bold/italic/heading/list/dialogue/quote
/// plus Pandoc-like wrap toggles). Pandoc wire forms come from hexabatz-core `ffiEmit*`.
///
/// Operates directly on the markdown string + the current `NSRange` selection — no UIKit —
/// so it is testable without a Simulator. Callers (`DocumentEditorController`) are responsible
/// for fetching the live selection from the active `UITextView` and for restoring the returned
/// `newSelectedRange` after applying `newText`.
///
/// Canonical normalize / chapter / note / link emitters remain in hexabatz-core via
/// `CanonicalMarkdown`. These toggles only insert or remove documented delimiters — they do
/// not reparse or rewrite Pandoc grammar.
///
/// All ranges are UTF-16 (`NSString`) based and clamped to composed-character boundaries before
/// any mutation — never pass a raw `UITextView.selectedRange` into `NSMutableString` unchecked.
enum MarkdownFormatting {
    /// Applies `command` to `text` at `selectedRange`, returning the mutated text and the
    /// selection that should be restored afterwards.
    static func apply(
        text: String,
        selectedRange: NSRange,
        command: DocumentEditorController.FormatCommand
    ) -> (newText: String, newSelectedRange: NSRange) {
        let range = clamped(selectedRange, in: text)
        switch command {
        case .bold:
            return toggleWrap(text: text, selectedRange: range, marker: "**")
        case .italic:
            return toggleWrap(text: text, selectedRange: range, marker: "*")
        case .strikethrough:
            return toggleDelimited(
                text: text,
                selectedRange: range,
                open: "~~",
                close: "~~",
                emit: ffiEmitStrikethrough
            )
        case .superscript:
            return toggleDelimited(
                text: text,
                selectedRange: range,
                open: "^",
                close: "^",
                emit: ffiEmitSuperscript
            )
        case .subscript:
            return toggleDelimited(
                text: text,
                selectedRange: range,
                open: "~",
                close: "~",
                emit: ffiEmitSubscript,
                isWrapped: isLoneTildePair
            )
        case .underline:
            return toggleDelimited(
                text: text,
                selectedRange: range,
                open: "[",
                close: "]{.underline}",
                emit: ffiEmitUnderlineSpan
            )
        case .smallcaps:
            return toggleDelimited(
                text: text,
                selectedRange: range,
                open: "[",
                close: "]{.smallcaps}",
                emit: ffiEmitSmallcaps
            )
        case .heading(let level):
            return toggleHeading(text: text, selectedRange: range, level: level)
        case .bulletList:
            return toggleLinePrefix(text: text, selectedRange: range, prefix: "- ")
        case .orderedList:
            return toggleLinePrefix(text: text, selectedRange: range, prefix: "1. ")
        case .dialogue:
            return toggleDialoguePrefix(text: text, selectedRange: range)
        case .blockquote:
            return toggleLinePrefix(text: text, selectedRange: range, prefix: "> ")
        }
    }

    /// Inserts inline math delimiters `$…$` via core `ffiEmitMathInline`.
    static func insertInlineMath(
        text: String,
        selectedRange: NSRange
    ) -> (newText: String, newSelectedRange: NSRange) {
        insertEmitted(
            text: text,
            selectedRange: clamped(selectedRange, in: text),
            emit: ffiEmitMathInline,
            openMarkerLength: 1
        )
    }

    /// Inserts display math via core `ffiEmitMathBlock` (`$$\n…\n$$`).
    static func insertDisplayMath(
        text: String,
        selectedRange: NSRange
    ) -> (newText: String, newSelectedRange: NSRange) {
        let range = clamped(selectedRange, in: text)
        let ns = text as NSString
        let body = range.length > 0 ? ns.substring(with: range) : ""
        let snippet = ffiEmitMathBlock(latex: body)
        let newText = ns.replacingCharacters(in: range, with: snippet)
        // Caret / selection inside the block body (after `$$\n`).
        let innerStart = range.location + 3
        let innerLen = (body as NSString).length
        if range.length > 0 {
            return (newText, clamped(NSRange(location: innerStart, length: innerLen), in: newText))
        }
        return (newText, clamped(NSRange(location: innerStart, length: 0), in: newText))
    }

    /// Inserts a Pandoc citation via core `ffiEmitCitation`.
    static func insertCitation(
        text: String,
        selectedRange: NSRange
    ) -> (newText: String, newSelectedRange: NSRange) {
        let range = clamped(selectedRange, in: text)
        let ns = text as NSString
        let key = range.length > 0 ? ns.substring(with: range) : ""
        let snippet = ffiEmitCitation(key: key, locator: nil)
        let newText = ns.replacingCharacters(in: range, with: snippet)
        let inner = range.location + 2
        let keyLen = (key as NSString).length
        return (newText, clamped(NSRange(location: inner, length: keyLen), in: newText))
    }

    /// Inserts `snippet` at `selectedRange` (replacing any selected text), collapsing the
    /// selection to just after the inserted snippet. Used by `setLink` to place a markdown
    /// link at the cursor instead of appending it at the document end.
    static func insertingSnippet(
        _ snippet: String,
        into text: String,
        selectedRange: NSRange
    ) -> (newText: String, newSelectedRange: NSRange) {
        let range = clamped(selectedRange, in: text)
        let ns = text as NSString
        let newText = ns.replacingCharacters(in: range, with: snippet)
        let cursor = range.location + (snippet as NSString).length
        return (newText, clamped(NSRange(location: cursor, length: 0), in: newText))
    }

    /// Clamps `range` to `text`'s UTF-16 length and snaps endpoints onto composed-character
    /// boundaries (so emoji / surrogate pairs are never split).
    static func clamped(_ range: NSRange, in text: String) -> NSRange {
        let ns = text as NSString
        let length = ns.length
        guard length > 0 else {
            return NSRange(location: 0, length: 0)
        }

        var start = min(max(0, range.location), length)
        var end = min(max(start, range.location + max(0, range.length)), length)

        if start < length {
            let seq = ns.rangeOfComposedCharacterSequence(at: start)
            if start > seq.location {
                start = seq.location
            }
        }
        if end < length {
            let seq = ns.rangeOfComposedCharacterSequence(at: end)
            let seqEnd = seq.location + seq.length
            if end > seq.location && end < seqEnd {
                end = seqEnd
            }
        } else {
            end = length
        }

        if start > end { start = end }
        return NSRange(location: start, length: end - start)
    }

    // MARK: - Shared insert

    /// Replace selection (or insert at caret) with `emit(body)` and select the inner body.
    /// Internal (not private) because `toggleDelimited` in `MarkdownFormatting+Wrap.swift` reuses it.
    static func insertEmitted(
        text: String,
        selectedRange: NSRange,
        emit: (String) -> String,
        openMarkerLength: Int
    ) -> (newText: String, newSelectedRange: NSRange) {
        let ns = text as NSString
        let range = clamped(selectedRange, in: text)
        let body = range.length > 0 ? ns.substring(with: range) : ""
        let snippet = emit(body)
        let newText = ns.replacingCharacters(in: range, with: snippet)
        let bodyLen = (body as NSString).length
        return (
            newText,
            clamped(NSRange(location: range.location + openMarkerLength, length: bodyLen), in: newText)
        )
    }
}
