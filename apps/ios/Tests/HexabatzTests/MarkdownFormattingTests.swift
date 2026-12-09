import Foundation
import Testing
@testable import Hexabatz

@Suite("MarkdownFormatting")
struct MarkdownFormattingTests {
    @Test("bold wraps and unwraps selection")
    func boldToggle() {
        let text = "hello world"
        let range = NSRange(location: 6, length: 5) // world
        let wrapped = MarkdownFormatting.apply(text: text, selectedRange: range, command: .bold)
        #expect(wrapped.newText == "hello **world**")
        #expect(wrapped.newSelectedRange == NSRange(location: 8, length: 5))

        let unwrapped = MarkdownFormatting.apply(
            text: wrapped.newText,
            selectedRange: wrapped.newSelectedRange,
            command: .bold
        )
        #expect(unwrapped.newText == "hello world")
    }

    @Test("italic wraps selection with single asterisks")
    func italicToggle() {
        let text = "hello world"
        let range = NSRange(location: 6, length: 5)
        let wrapped = MarkdownFormatting.apply(text: text, selectedRange: range, command: .italic)
        #expect(wrapped.newText == "hello *world*")
        #expect(wrapped.newSelectedRange == NSRange(location: 7, length: 5))
    }

    @Test("italic empty selection inserts markers with caret between")
    func italicEmptySelection() {
        let text = "ab"
        let range = NSRange(location: 1, length: 0)
        let result = MarkdownFormatting.apply(text: text, selectedRange: range, command: .italic)
        #expect(result.newText == "a**b") // two single asterisks; caret between
        #expect(result.newSelectedRange == NSRange(location: 2, length: 0))
    }

    @Test("bold empty selection inserts markers with caret between")
    func boldEmptySelection() {
        let text = "ab"
        let range = NSRange(location: 1, length: 0)
        let result = MarkdownFormatting.apply(text: text, selectedRange: range, command: .bold)
        #expect(result.newText == "a****b")
        #expect(result.newSelectedRange == NSRange(location: 3, length: 0))
    }

    @Test("bold wraps selection that includes emoji without splitting surrogates")
    func boldWithEmojiInSelection() {
        let text = "hi 👋 there"
        // "👋" is one scalar / two UTF-16 units at UTF-16 offset 3.
        let wave = (text as NSString).range(of: "👋")
        #expect(wave.length == 2)
        let result = MarkdownFormatting.apply(text: text, selectedRange: wave, command: .bold)
        #expect(result.newText == "hi **👋** there")
        #expect(result.newSelectedRange == NSRange(location: wave.location + 2, length: 2))
        // Selection must stay on composed-character boundaries.
        let selected = (result.newText as NSString).substring(with: result.newSelectedRange)
        #expect(selected == "👋")
    }

    @Test("clamp snaps range that would split an emoji surrogate pair")
    func clampSplitsEmoji() {
        let text = "a👋b"
        // UTF-16: a(1) + wave(2) + b(1). Offset 2 sits inside the emoji.
        let split = NSRange(location: 2, length: 1)
        let clamped = MarkdownFormatting.clamped(split, in: text)
        #expect(clamped.location == 1)
        #expect(clamped.length == 2)
        #expect((text as NSString).substring(with: clamped) == "👋")
    }

    @Test("bold with out-of-bounds selection clamps instead of crashing")
    func boldOutOfBoundsSelection() {
        let text = "hello"
        let range = NSRange(location: 50, length: 10)
        let result = MarkdownFormatting.apply(text: text, selectedRange: range, command: .bold)
        #expect(result.newText == "hello****")
        #expect(result.newSelectedRange.location == (result.newText as NSString).length - 2)
        #expect(result.newSelectedRange.length == 0)
    }

    @Test("bold at end of text with empty selection")
    func boldAtEnd() {
        let text = "hello"
        let range = NSRange(location: 5, length: 0)
        let result = MarkdownFormatting.apply(text: text, selectedRange: range, command: .bold)
        #expect(result.newText == "hello****")
        #expect(result.newSelectedRange == NSRange(location: 7, length: 0))
    }

    @Test("heading toggle adds and removes ATX prefix")
    func headingToggle() {
        let text = "Title"
        let range = NSRange(location: 0, length: 5)
        let h1 = MarkdownFormatting.apply(text: text, selectedRange: range, command: .heading(1))
        #expect(h1.newText == "# Title")

        let off = MarkdownFormatting.apply(
            text: h1.newText,
            selectedRange: NSRange(location: 0, length: 7),
            command: .heading(1)
        )
        #expect(off.newText == "Title")
    }

    @Test("heading on empty document inserts prefix")
    func headingEmptyDocument() {
        let result = MarkdownFormatting.apply(
            text: "",
            selectedRange: NSRange(location: 0, length: 0),
            command: .heading(1)
        )
        #expect(result.newText == "# ")
    }

    @Test("heading on multi-line selection")
    func headingMultiLine() {
        let text = "one\ntwo"
        let range = NSRange(location: 0, length: 7)
        let result = MarkdownFormatting.apply(text: text, selectedRange: range, command: .heading(2))
        #expect(result.newText == "## one\n## two")
    }

    @Test("bullet list applies to all selected lines")
    func bulletListMultiLine() {
        let text = "alpha\nbeta\ngamma"
        // Select from start of alpha through end of beta
        let range = NSRange(location: 0, length: 11)
        let result = MarkdownFormatting.apply(text: text, selectedRange: range, command: .bulletList)
        #expect(result.newText == "- alpha\n- beta\ngamma")

        let toggledOff = MarkdownFormatting.apply(
            text: result.newText,
            selectedRange: NSRange(location: 0, length: 15),
            command: .bulletList
        )
        #expect(toggledOff.newText == "alpha\nbeta\ngamma")
    }

    @Test("blockquote applies to all selected lines")
    func blockquoteMultiLine() {
        let text = "one\ntwo"
        let range = NSRange(location: 0, length: 7)
        let result = MarkdownFormatting.apply(text: text, selectedRange: range, command: .blockquote)
        #expect(result.newText == "> one\n> two")
    }

    @Test("dialogue prefix uses the em dash and accepts ---")
    func dialogueToggle() {
        let text = "Who is there?"
        let range = NSRange(location: 0, length: 13)
        let added = MarkdownFormatting.apply(text: text, selectedRange: range, command: .dialogue)
        #expect(added.newText == "— Who is there?")

        let removed = MarkdownFormatting.apply(
            text: added.newText,
            selectedRange: NSRange(location: 0, length: (added.newText as NSString).length),
            command: .dialogue
        )
        #expect(removed.newText == "Who is there?")

        let ascii = MarkdownFormatting.apply(
            text: "--- A friend, she said.",
            selectedRange: NSRange(location: 0, length: 23),
            command: .dialogue
        )
        #expect(ascii.newText == "A friend, she said.")
    }

    @Test("ordered list prefix on multi-line selection")
    func orderedListMultiLine() {
        let text = "a\nb"
        let range = NSRange(location: 0, length: 3)
        let result = MarkdownFormatting.apply(text: text, selectedRange: range, command: .orderedList)
        #expect(result.newText == "1. a\n1. b")
    }

    @Test("insertingSnippet replaces selection and places caret after")
    func insertingSnippet() {
        let text = "hello world"
        let range = NSRange(location: 6, length: 5)
        let result = MarkdownFormatting.insertingSnippet(
            "[x](https://example.com)",
            into: text,
            selectedRange: range
        )
        #expect(result.newText == "hello [x](https://example.com)")
        #expect(result.newSelectedRange.length == 0)
        #expect(result.newSelectedRange.location == (result.newText as NSString).length)
    }

    @Test("insertingSnippet with out-of-bounds selection inserts at end")
    func insertingSnippetOutOfBounds() {
        let text = "hi"
        let result = MarkdownFormatting.insertingSnippet(
            "X",
            into: text,
            selectedRange: NSRange(location: 99, length: 5)
        )
        #expect(result.newText == "hiX")
        #expect(result.newSelectedRange == NSRange(location: 3, length: 0))
    }

    @Test("insertingSnippet chapter marker at caret")
    func insertingChapterMarker() {
        let text = "body"
        let marker = "<!-- section: chapter title=\"Intro\" -->"
        let result = MarkdownFormatting.insertingSnippet(
            "\n" + marker + "\n",
            into: text,
            selectedRange: NSRange(location: 4, length: 0)
        )
        #expect(result.newText.contains(marker))
        #expect(result.newSelectedRange.length == 0)
        #expect(result.newSelectedRange.location == (result.newText as NSString).length)
    }

    @Test("strikethrough wraps with ~~ and unwraps")
    func strikethroughToggle() {
        let text = "hello world"
        let range = NSRange(location: 6, length: 5)
        let wrapped = MarkdownFormatting.apply(text: text, selectedRange: range, command: .strikethrough)
        #expect(wrapped.newText == "hello ~~world~~")
        let unwrapped = MarkdownFormatting.apply(
            text: wrapped.newText,
            selectedRange: wrapped.newSelectedRange,
            command: .strikethrough
        )
        #expect(unwrapped.newText == "hello world")
    }

    @Test("superscript wraps with ^")
    func superscriptToggle() {
        let text = "mc2"
        let range = NSRange(location: 2, length: 1)
        let wrapped = MarkdownFormatting.apply(text: text, selectedRange: range, command: .superscript)
        #expect(wrapped.newText == "mc^2^")
    }

    @Test("subscript wraps with ~ without eating strikethrough")
    func subscriptDoesNotUnwrapStrike() {
        let text = "~~draft~~"
        // Select "draft" inside strikethrough — subscript must wrap, not strip one tilde.
        let range = NSRange(location: 2, length: 5)
        let result = MarkdownFormatting.apply(text: text, selectedRange: range, command: .subscript)
        #expect(result.newText == "~~~draft~~~")
    }

    @Test("subscript unwraps lone ~ markers")
    func subscriptToggle() {
        let text = "H2O"
        let range = NSRange(location: 1, length: 1)
        let wrapped = MarkdownFormatting.apply(text: text, selectedRange: range, command: .subscript)
        #expect(wrapped.newText == "H~2~O")
        let unwrapped = MarkdownFormatting.apply(
            text: wrapped.newText,
            selectedRange: wrapped.newSelectedRange,
            command: .subscript
        )
        #expect(unwrapped.newText == "H2O")
    }

    @Test("underline toggles Pandoc span wire form")
    func underlineSpanToggle() {
        let text = "stress"
        let range = NSRange(location: 0, length: 6)
        let wrapped = MarkdownFormatting.apply(text: text, selectedRange: range, command: .underline)
        #expect(wrapped.newText == "[stress]{.underline}")
        let unwrapped = MarkdownFormatting.apply(
            text: wrapped.newText,
            selectedRange: wrapped.newSelectedRange,
            command: .underline
        )
        #expect(unwrapped.newText == "stress")
    }

    @Test("smallcaps toggles Pandoc span wire form")
    func smallcapsSpanToggle() {
        let text = "caps"
        let range = NSRange(location: 0, length: 4)
        let wrapped = MarkdownFormatting.apply(text: text, selectedRange: range, command: .smallcaps)
        #expect(wrapped.newText == "[caps]{.smallcaps}")
    }

    @Test("insertInlineMath wraps selection in $")
    func insertInlineMath() {
        let text = "E = mc^2"
        let range = NSRange(location: 0, length: 8)
        let result = MarkdownFormatting.insertInlineMath(text: text, selectedRange: range)
        #expect(result.newText == "$E = mc^2$")
    }

    @Test("insertCitation wraps selection as [@key]")
    func insertCitation() {
        let text = "smith2020"
        let range = NSRange(location: 0, length: 9)
        let result = MarkdownFormatting.insertCitation(text: text, selectedRange: range)
        #expect(result.newText == "[@smith2020]")
    }
}
