import Foundation
import Testing
@testable import Hexabatz

/// Coverage of `MarkdownSyntaxTokenizer` (UniFFI Pandoc/dialogue matchers + host bold/italic/link)
/// against the Agent A golden fixtures. No Simulator required — the UIKit attribute pass is
/// covered by `MarkdownSyntaxHighlighterTests`.
struct MarkdownSyntaxTokenizerTests {
    // MARK: - Per-fixture kind detection

    @Test("minimal.md detects bold and italic")
    func minimalKinds() throws {
        let markdown = try loadFixture("minimal")
        let kinds = tokenKinds(in: markdown)
        #expect(kinds.contains(.bold))
        #expect(kinds.contains(.italic))
        #expect(!kinds.contains { if case .heading = $0 { return true }; return false })
    }

    @Test("underscore italic _text_ is tokenized")
    func underscoreItalic() {
        let markdown = "has _italic_ word"
        let kinds = tokenKinds(in: markdown)
        #expect(kinds.contains(.italic))
        let tokens = tokenize(markdown)
        let italic = tokens.first { $0.kind == .italic }
        #expect(italic != nil)
        #expect(substring(markdown, of: italic!.contentRange) == "italic")
    }

    @Test("headings-lists.md detects H1–H3 and both list styles")
    func headingsListsKinds() throws {
        let markdown = try loadFixture("headings-lists")
        let kinds = tokenKinds(in: markdown)
        #expect(kinds.contains(.heading(level: 1)))
        #expect(kinds.contains(.heading(level: 2)))
        #expect(kinds.contains(.heading(level: 3)))
        #expect(kinds.contains(.bulletListItem))
        #expect(kinds.contains(.orderedListItem))
    }

    @Test("links-quotes.md detects links and blockquotes")
    func linksQuotesKinds() throws {
        let markdown = try loadFixture("links-quotes")
        let kinds = tokenKinds(in: markdown)
        #expect(kinds.filter { $0 == .link }.count >= 2)
        #expect(kinds.filter { $0 == .blockquote }.count >= 2)
    }

    @Test("dialogue.md detects em-dash dialogue lines")
    func dialogueKinds() throws {
        let markdown = try loadFixture("dialogue")
        let kinds = tokenKinds(in: markdown)
        #expect(kinds.filter { $0 == .dialogue }.count == 2)
    }

    @Test("ASCII --- at line start is tokenized as dialogue")
    func asciiDialoguePrefix() {
        let markdown = "--- Who is there?"
        let tokens = tokenize(markdown)
        let dialogue = tokens.first { $0.kind == .dialogue }
        #expect(dialogue != nil)
        #expect(substring(markdown, of: dialogue!.contentRange) == "Who is there?")
    }

    @Test("chapter-note.md detects chapter marker plus headings")
    func chapterNoteKinds() throws {
        let markdown = try loadFixture("chapter-note")
        let kinds = tokenKinds(in: markdown)
        #expect(kinds.contains(.chapterMarker))
        #expect(kinds.contains(.heading(level: 1)))
        #expect(kinds.contains(.heading(level: 2)))
    }

    @Test("mixed.md detects the full subset including note links as links")
    func mixedKinds() throws {
        let markdown = try loadFixture("mixed")
        let kinds = tokenKinds(in: markdown)
        #expect(kinds.contains(.bold))
        #expect(kinds.contains(.italic))
        #expect(kinds.contains(.heading(level: 1)))
        #expect(kinds.contains(.heading(level: 2)))
        #expect(kinds.contains(.heading(level: 3)))
        #expect(kinds.contains(.bulletListItem))
        #expect(kinds.contains(.orderedListItem))
        #expect(kinds.contains(.link))
        #expect(kinds.contains(.blockquote))
        #expect(kinds.contains(.chapterMarker))
    }

    // MARK: - Pandoc-like highlight tokens (wire left intact)

    @Test("pandoc-sup-sub-strike.md detects superscript, subscript, strikethrough")
    func pandocSupSubStrikeKinds() throws {
        let markdown = try loadFixture("pandoc-sup-sub-strike")
        let kinds = tokenKinds(in: markdown)
        #expect(kinds.contains(.superscript))
        #expect(kinds.contains(.subscript))
        #expect(kinds.contains(.strikethrough))
        // Same line: ~~draft~~ and H~2~O must both tokenize (strike before sub).
        let tokens = tokenize(markdown)
        let strike = tokens.first { $0.kind == .strikethrough }
        let sub = tokens.first { $0.kind == .subscript }
        #expect(strike != nil)
        #expect(sub != nil)
        #expect(substring(markdown, of: strike!.contentRange) == "brouillon" || substring(markdown, of: strike!.contentRange) == "draft")
        #expect(substring(markdown, of: sub!.contentRange) == "2")
    }

    @Test("superscript and subscript expose caret/tilde marker ranges for visual collapse")
    func pandocSupSubMarkerRanges() throws {
        let markdown = "que les ^enfants^ et H~2~O"
        let tokens = tokenize(markdown)
        let sup = try #require(tokens.first { $0.kind == .superscript })
        let sub = try #require(tokens.first { $0.kind == .subscript })
        #expect(substring(markdown, of: sup.contentRange) == "enfants")
        #expect(substring(markdown, of: sub.contentRange) == "2")
        #expect(sup.markerRanges.count == 2)
        #expect(sub.markerRanges.count == 2)
        #expect(substring(markdown, of: sup.markerRanges[0]) == "^")
        #expect(substring(markdown, of: sup.markerRanges[1]) == "^")
        #expect(substring(markdown, of: sub.markerRanges[0]) == "~")
        #expect(substring(markdown, of: sub.markerRanges[1]) == "~")
    }

    @Test("strikethrough claims ~~ before subscript on the same line")
    func strikeBeforeSubscriptOrder() throws {
        let markdown = "keep ~~draft~~ and H~2~O apart"
        let tokens = tokenize(markdown)
        let strike = try #require(tokens.first { $0.kind == .strikethrough })
        let sub = try #require(tokens.first { $0.kind == .subscript })
        #expect(substring(markdown, of: strike.contentRange) == "draft")
        #expect(substring(markdown, of: sub.contentRange) == "2")
        #expect(!tokens.contains { $0.kind == .superscript })
    }

    @Test("pandoc-spans.md detects smallcaps and underline")
    func pandocSpansKinds() throws {
        let markdown = try loadFixture("pandoc-spans")
        let kinds = tokenKinds(in: markdown)
        #expect(kinds.contains(.smallcaps))
        #expect(kinds.contains(.underline))
        let tokens = tokenize(markdown)
        #expect(substring(markdown, of: try firstContent(tokens, kind: .underline)) == "underline")
    }

    @Test("pandoc-math.md detects inline and display math without corrupting source")
    func pandocMathKinds() throws {
        let original = try loadFixture("pandoc-math")
        var working = original
        let kinds = tokenKinds(in: working)
        #expect(kinds.contains(.inlineMath))
        #expect(kinds.contains(.displayMath))
        #expect(working == original)
        // Exponent inside $E = mc^2$ must not become superscript.
        let inline = tokenize(working).first { $0.kind == .inlineMath }
        #expect(inline != nil)
        #expect(substring(working, of: inline!.contentRange).contains("mc^2"))
        #expect(!kinds.contains(.superscript))
    }

    @Test("pandoc-citations.md detects [@cite] distinct from note links")
    func pandocCitationKinds() throws {
        let markdown = try loadFixture("pandoc-citations")
        let tokens = tokenize(markdown)
        let cites = tokens.filter {
            if case .citation = $0.kind { return true }
            return false
        }
        #expect(cites.count >= 2)
        #expect(!tokens.contains {
            if case .noteLink = $0.kind { return true }
            return false
        })
        #expect(substring(markdown, of: cites[0].contentRange).contains("smith2020"))
    }

    @Test("tokenizer leaves pandoc fixtures unchanged", arguments: [
        "pandoc-sup-sub-strike", "pandoc-spans", "pandoc-math", "pandoc-citations",
    ])
    func doesNotMutatePandocSource(fixture: String) throws {
        let original = try loadFixture(fixture)
        var working = original
        let range = NSRange(location: 0, length: (working as NSString).length)
        let tokens = MarkdownSyntaxTokenizer.tokenize(working, in: range)
        #expect(working == original)
        assertRangesValid(tokens, in: original)
    }

    // MARK: - Ranges only (no source mutation)

    @Test("tokenizer leaves every fixture string unchanged", arguments: [
        "minimal", "headings-lists", "links-quotes", "dialogue", "chapter-note", "mixed",
    ])
    func doesNotMutateSource(fixture: String) throws {
        let original = try loadFixture(fixture)
        var working = original
        let range = NSRange(location: 0, length: (working as NSString).length)
        let tokens = MarkdownSyntaxTokenizer.tokenize(working, in: range)
        #expect(working == original)
        assertRangesValid(tokens, in: original)
    }

    @Test("token content ranges extract expected snippets from fixtures")
    func contentSnippets() throws {
        let minimal = try loadFixture("minimal")
        let minimalTokens = tokenize(minimal)
        #expect(substring(minimal, of: try firstContent(minimalTokens, kind: .bold)) == "bold")
        #expect(substring(minimal, of: try firstContent(minimalTokens, kind: .italic)) == "italic")

        let chapterNote = try loadFixture("chapter-note")
        let chapterTokens = tokenize(chapterNote)
        #expect(substring(chapterNote, of: try firstContent(chapterTokens, kind: .chapterMarker)) == "Departure")

        let mixed = try loadFixture("mixed")
        let mixedTokens = tokenize(mixed)
        #expect(substring(mixed, of: try firstContent(mixedTokens, kind: .chapterMarker)) == "Arrival")
        #expect(substring(mixed, of: try firstContent(mixedTokens, kind: .link)) == "the guide")
        let noteLink = mixedTokens.first {
            if case .noteLink = $0.kind { return true }
            return false
        }
        #expect(noteLink != nil)
        #expect(substring(mixed, of: noteLink!.contentRange) == "[1]")
    }

    @Test("parentheses citation style shows (1) label in visual token")
    func noteLinkParenthesesStyle() throws {
        let markdown = NoteCitationStyle.parentheses.applyMobileVisualLabels(
            to: "See [1](note:note-a) here."
        )
        let tokens = tokenize(markdown, noteCitationStyle: .parentheses)
        let noteLink = tokens.first {
            if case .noteLink = $0.kind { return true }
            return false
        }
        #expect(noteLink != nil)
        #expect(substring(markdown, of: noteLink!.contentRange) == "(1)")
    }

    @Test("normalizeLabels strips decorative wrappers from note link labels")
    func normalizeNoteLinkLabels() {
        let normalized = NoteCitationStyle.normalizeLabels(
            in: "See [(1)](note:note-a) and [2](note:note-b)."
        )
        #expect(normalized.contains("[1](note:note-a)"))
        #expect(normalized.contains("[2](note:note-b)"))
    }

    @Test("normalizeLabels strips [[N]] and TipTap-escaped labels to bare wire form")
    func normalizeEscapedAndDoubleWrappedLabels() {
        let doubleWrapped = NoteCitationStyle.normalizeLabels(
            in: #"See [[1]](note:note-a) here."#
        )
        #expect(doubleWrapped == "See [1](note:note-a) here.")
        #expect(!doubleWrapped.contains("[["))

        let tipTapEscaped = NoteCitationStyle.normalizeLabels(
            in: #"See [\[1\]](note:note-a) here."#
        )
        #expect(tipTapEscaped == "See [1](note:note-a) here.")
        #expect(!tipTapEscaped.contains("\\["))

        let visualRoundTrip = NoteCitationStyle.normalizeLabels(
            in: NoteCitationStyle.parentheses.applyMobileVisualLabels(
                to: "See [1](note:note-a)."
            )
        )
        #expect(visualRoundTrip == "See [1](note:note-a).")
        #expect(NoteCitationStyle.wireLabel(1) == "1")
    }

    // MARK: - Helpers

    private func tokenize(
        _ markdown: String,
        noteCitationStyle: NoteCitationStyle = .default
    ) -> [MarkdownToken] {
        let range = NSRange(location: 0, length: (markdown as NSString).length)
        return MarkdownSyntaxTokenizer.tokenize(
            markdown,
            in: range,
            noteCitationStyle: noteCitationStyle
        )
    }

    private func tokenKinds(in markdown: String) -> [MarkdownTokenKind] {
        tokenize(markdown).map(\.kind)
    }

    private func firstContent(_ tokens: [MarkdownToken], kind: MarkdownTokenKind) throws -> NSRange {
        try #require(tokens.first { $0.kind == kind }?.contentRange)
    }

    private func substring(_ text: String, of range: NSRange) -> String {
        (text as NSString).substring(with: range)
    }

    private func assertRangesValid(_ tokens: [MarkdownToken], in text: String) {
        let length = (text as NSString).length
        for token in tokens {
            #expect(token.range.location >= 0)
            #expect(token.range.location + token.range.length <= length)
            #expect(token.contentRange.location >= 0)
            #expect(token.contentRange.location + token.contentRange.length <= length)
            for marker in token.markerRanges {
                #expect(marker.location >= 0)
                #expect(marker.location + marker.length <= length)
            }
        }
    }

    private func loadFixture(_ name: String) throws -> String {
        guard let url = Bundle.module.url(forResource: name, withExtension: "md", subdirectory: "Fixtures")
            ?? Bundle.module.url(forResource: name, withExtension: "md")
        else {
            throw FixtureError.missing(name)
        }
        return try String(contentsOf: url, encoding: .utf8)
    }

    private enum FixtureError: Error {
        case missing(String)
    }
}
