#if canImport(UIKit)
import Foundation
import Testing
import UIKit
@testable import Hexabatz

/// Coverage of the UIKit attribute pass (`MarkdownSyntaxHighlighter`). Token detection itself
/// is covered by `MarkdownSyntaxTokenizerTests`. No Simulator-only APIs are needed, but the
/// suite only compiles where UIKit exists.
struct MarkdownSyntaxHighlighterTests {
    @Test("highlighter attribute pass does not mutate underlying string")
    func highlighterDoesNotMutateString() throws {
        let original = try loadFixture("mixed")
        let storage = NSMutableAttributedString(string: original)
        MarkdownSyntaxHighlighter.applyHighlighting(
            to: storage,
            in: fullRange(of: storage),
            theme: theme
        )
        #expect(storage.string == original)
    }

    @Test("note link citations get superscript link attributes")
    func noteLinkHighlightAttributes() {
        let markdown = "See [1](note:note-a) here."
        let storage = NSMutableAttributedString(string: markdown)
        MarkdownSyntaxHighlighter.applyHighlighting(
            to: storage,
            in: fullRange(of: storage),
            theme: theme
        )
        let citationRange = NSRange(location: 4, length: 3)
        let link = storage.attribute(.link, at: citationRange.location, effectiveRange: nil) as? URL
        #expect(link?.scheme == "note")
        #expect(storage.attribute(.baselineOffset, at: citationRange.location, effectiveRange: nil) != nil)
    }

    @Test("note link URL tail collapses to zero horizontal advance")
    func noteLinkUrlTailHasZeroExpansion() throws {
        let markdown = "Beni Hill[5](note:abcdefghijklmnop) ?\""
        let storage = NSMutableAttributedString(string: markdown)
        let full = fullRange(of: storage)
        MarkdownSyntaxHighlighter.applyHighlighting(to: storage, in: full, theme: theme)
        let tokens = MarkdownSyntaxTokenizer.tokenize(markdown, in: full)
        let noteLink = try #require(tokens.first {
            if case .noteLink = $0.kind { return true }
            return false
        })
        let urlTail = try #require(noteLink.markerRanges.last)
        let expansion = storage.attribute(.expansion, at: urlTail.location, effectiveRange: nil) as? NSNumber
        #expect(expansion?.doubleValue == 0.0)
        let tailFont = storage.attribute(.font, at: urlTail.location, effectiveRange: nil) as? UIFont
        #expect((tailFont?.pointSize ?? 16) < 1)
    }

    @Test("chapter markers get scroll-mode chip attributes")
    func chapterMarkerChipAttributes() throws {
        let markdown = try loadFixture("chapter-note")
        let storage = NSMutableAttributedString(string: markdown)
        let full = fullRange(of: storage)
        MarkdownSyntaxHighlighter.applyHighlighting(to: storage, in: full, theme: theme)
        let tokens = MarkdownSyntaxTokenizer.tokenize(markdown, in: full)
        let chapter = try #require(tokens.first { $0.kind == .chapterMarker })
        let chip = storage.attribute(.chapterChip, at: chapter.range.location, effectiveRange: nil)
        #expect(chip is ChapterChipStyle)
        let paragraph = storage.attribute(
            .paragraphStyle,
            at: chapter.range.location,
            effectiveRange: nil
        ) as? NSParagraphStyle
        #expect(paragraph != nil)
        #expect((paragraph?.paragraphSpacingBefore ?? 0) > 0)
        #expect(storage.string == markdown)
        #expect(substring(markdown, of: chapter.contentRange) == "Departure")
        let chipStyle = try #require(chip as? ChapterChipStyle)
        #expect(chipStyle.title == "Departure")
        #expect(chipStyle.prefix.isEmpty)
        #expect(chipStyle.displayTitle == "Departure")
        #expect(chipStyle.showsPencil)
        let rect = CGRect(x: 0, y: 0, width: 320, height: 40)
        let frames = chipStyle.frames(in: rect)
        #expect(frames.label.maxX <= frames.pencil.minX)
        #expect(chipStyle.zone(at: CGPoint(x: frames.pencil.midX, y: frames.pencil.midY), in: rect) == .pencil)
        #expect(chipStyle.zone(at: CGPoint(x: frames.label.midX, y: frames.label.midY), in: rect) == .label)
    }

    @Test("markers are always collapsed to zero width (no caret/selection reveal)")
    func markersAlwaysCollapsed() throws {
        let markdown = "que les ^enfants^ et H~2~O et **gras** plus"
        let storage = NSMutableAttributedString(string: markdown)
        let full = fullRange(of: storage)
        MarkdownSyntaxHighlighter.applyHighlighting(to: storage, in: full, theme: theme)
        let tokens = MarkdownSyntaxTokenizer.tokenize(markdown, in: full)
        let sup = try #require(tokens.first { $0.kind == .superscript })
        let sub = try #require(tokens.first { $0.kind == .subscript })
        let bold = try #require(tokens.first { $0.kind == .bold })
        for marker in sup.markerRanges + sub.markerRanges + bold.markerRanges {
            let font = storage.attribute(.font, at: marker.location, effectiveRange: nil) as? UIFont
            #expect((font?.pointSize ?? 16) < 1)
            let color = storage.attribute(.foregroundColor, at: marker.location, effectiveRange: nil) as? UIColor
            #expect((color?.cgColor.alpha ?? 1) == 0)
            let expansion = storage.attribute(.expansion, at: marker.location, effectiveRange: nil) as? NSNumber
            #expect(expansion?.doubleValue == 0.0)
        }
        let contentFont = storage.attribute(.font, at: sup.contentRange.location, effectiveRange: nil) as? UIFont
        #expect((contentFont?.pointSize ?? 16) < 16)
        #expect(storage.attribute(.baselineOffset, at: sup.contentRange.location, effectiveRange: nil) != nil)
        #expect(storage.string == markdown)
    }

    @Test("list prefixes stay muted but visible")
    func listMarkersStayVisible() throws {
        let markdown = "- item\n1. other"
        let storage = NSMutableAttributedString(string: markdown)
        let full = fullRange(of: storage)
        MarkdownSyntaxHighlighter.applyHighlighting(to: storage, in: full, theme: theme)
        let tokens = MarkdownSyntaxTokenizer.tokenize(markdown, in: full)
        let listTokens = tokens.filter { $0.kind == .bulletListItem || $0.kind == .orderedListItem }
        #expect(listTokens.count == 2)
        for marker in listTokens.flatMap(\.markerRanges) {
            let font = storage.attribute(.font, at: marker.location, effectiveRange: nil) as? UIFont
            #expect((font?.pointSize ?? 0) >= 1)
            let color = storage.attribute(.foregroundColor, at: marker.location, effectiveRange: nil) as? UIColor
            #expect((color?.cgColor.alpha ?? 0) > 0)
        }
    }

    // MARK: - Helpers

    private var theme: MarkdownSyntaxHighlighter.Theme {
        .init(
            baseFont: .systemFont(ofSize: 16),
            typography: .default,
            textColor: .label,
            accentColor: .systemBlue,
            noteCitationStyle: .default
        )
    }

    private func fullRange(of storage: NSAttributedString) -> NSRange {
        NSRange(location: 0, length: storage.length)
    }

    private func substring(_ text: String, of range: NSRange) -> String {
        (text as NSString).substring(with: range)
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
#endif
