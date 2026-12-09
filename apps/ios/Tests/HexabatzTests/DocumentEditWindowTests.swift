import Foundation
import Testing
@testable import Hexabatz

@Suite("DocumentEditWindow")
struct DocumentEditWindowTests {
    // MARK: - Policy

    @Test("Policy: docs under 80k stay full-document")
    func policyBelowThreshold() {
        #expect(!DocumentEditWindowPolicy.shouldUseWindow(contentUTF16Count: 80_000))
        #expect(!DocumentEditWindowPolicy.shouldUseWindow(contentUTF16Count: 12))
        #expect(DocumentEditWindow.make(fullContent: String(repeating: "a", count: 1_000)) == nil)
    }

    @Test("Policy: docs over 80k activate the window")
    func policyAboveThreshold() {
        #expect(DocumentEditWindowPolicy.shouldUseWindow(contentUTF16Count: 80_001))
        let body = String(repeating: "a\n\n", count: 30_000) // > 80k
        #expect(DocumentEditWindow.make(fullContent: body) != nil)
    }

    @Test("Policy: no shift while first responder with recent edits")
    func policyQuietPeriod() {
        #expect(
            !DocumentEditWindowPolicy.canShiftWindow(
                isFirstResponder: true,
                nanosecondsSinceLastEdit: 100_000_000
            )
        )
        #expect(
            DocumentEditWindowPolicy.canShiftWindow(
                isFirstResponder: true,
                nanosecondsSinceLastEdit: 400_000_000
            )
        )
        #expect(
            DocumentEditWindowPolicy.canShiftWindow(
                isFirstResponder: false,
                nanosecondsSinceLastEdit: 0
            )
        )
    }

    // MARK: - Partition (chapters)

    @Test("500p fixture partitions into 12 chapter segments")
    func fixtureTwelveChapters() throws {
        let markdown = try loadFixture("long-doc-500p")
        let index = DocumentSegmentIndex.build(from: markdown)
        #expect(index.count == 12)
        let total = index.ranges.reduce(0) { $0 + $1.length }
        #expect(total == (markdown as NSString).length)
        // Contiguous coverage from 0.
        #expect(index.ranges.first?.location == 0)
        for i in 1..<index.count {
            let prev = index.ranges[i - 1]
            #expect(prev.location + prev.length == index.ranges[i].location)
        }
    }

    // MARK: - Fallback `\n\n`

    @Test("Fallback prose without markers splits on paragraph breaks, not mid-word")
    func fallbackParagraphBoundaries() {
        var paragraphs: [String] = []
        for i in 0..<200 {
            // ~400 chars each → total well over 80k
            paragraphs.append(String(repeating: "word\(i) ", count: 50))
        }
        let prose = paragraphs.joined(separator: "\n\n")
        #expect((prose as NSString).length > DocumentEditWindowPolicy.activationThresholdUTF16)

        let index = DocumentSegmentIndex.build(from: prose)
        #expect(index.count >= 2)

        let ns = prose as NSString
        for range in index.ranges.dropLast() {
            let end = range.location + range.length
            guard end >= 2, end <= ns.length else { continue }
            let tail = ns.substring(with: NSRange(location: end - 2, length: 2))
            #expect(tail == "\n\n")
        }
        // No segment should start mid-word (after a letter without whitespace/newline before).
        for range in index.ranges.dropFirst() {
            let start = range.location
            guard start > 0 else { continue }
            let before = ns.character(at: start - 1)
            #expect(before == 10 /* \n */ || before == 32 /* space */)
        }
    }

    // MARK: - Soft cap

    @Test("Soft cap: huge chapter with neighbors is subdivided")
    func softCapSubdividesHugeChapter() {
        let hugeBody = String(repeating: "paragraph text goes here.\n\n", count: 8_000) // ~200k+
        let markdown = """
            <!-- section: chapter title="Tiny" -->

            Short.

            <!-- section: chapter title="Huge" -->

            \(hugeBody)

            <!-- section: chapter title="After" -->

            Tail.
            """
        #expect((markdown as NSString).length > DocumentEditWindowPolicy.softWindowCapUTF16)
        let index = DocumentSegmentIndex.build(from: markdown)
        #expect(index.count > 3)
        #expect(index.ranges.allSatisfy { $0.length <= DocumentEditWindowPolicy.softWindowCapUTF16 })
    }

    // MARK: - Splice + mapping

    @Test("splice round-trip leaves text outside the window unchanged")
    func spliceRoundTrip() throws {
        let markdown = try loadFixture("long-doc-500p")
        var window = try #require(DocumentEditWindow.make(
            fullContent: markdown,
            preferredAbsoluteOffset: 200_000
        ))
        let ns = markdown as NSString
        let originalStart = window.mountedAbsoluteRange.location
        let mountedEnd = originalStart + window.mountedAbsoluteRange.length
        let prefix = ns.substring(to: originalStart)
        let suffix = ns.substring(from: mountedEnd)

        let editedLocal = window.mountedMarkdown + "\n\nEDIT_MARKER\n"
        window.splice(localMarkdown: editedLocal)

        let after = window.fullContent as NSString
        #expect(after.substring(to: originalStart) == prefix)
        #expect(window.fullContent.contains("EDIT_MARKER"))
        let newSuffixStart = originalStart + (editedLocal as NSString).length
        #expect(after.substring(from: newSuffixStart) == suffix)
    }

    @Test("local↔absolute mapping is consistent at slot boundaries")
    func mappingAtBoundaries() throws {
        let markdown = try loadFixture("long-doc-500p")
        var window = try #require(DocumentEditWindow.make(
            fullContent: markdown,
            preferredAbsoluteOffset: 120_000
        ))
        #expect(window.mountedSegmentRange.count >= 2)

        let startAbs = window.mountedAbsoluteRange.location
        let endAbs = startAbs + window.mountedAbsoluteRange.length
        #expect(window.localOffset(fromAbsolute: startAbs) == 0)
        #expect(window.absoluteOffset(fromLocal: 0) == startAbs)
        #expect(window.localOffset(fromAbsolute: endAbs) == window.mountedAbsoluteRange.length)
        #expect(window.absoluteOffset(fromLocal: window.mountedAbsoluteRange.length) == endAbs)

        // Outside the window → nil
        if startAbs > 0 {
            #expect(window.localOffset(fromAbsolute: startAbs - 1) == nil)
        }
        if endAbs < (markdown as NSString).length {
            #expect(window.localOffset(fromAbsolute: endAbs + 1) == nil)
        }

        #expect(window.shift(by: 1))
        #expect(window.canShiftBackward)
    }

    @Test("focusGlobalLine remounts around the target chapter")
    func focusGlobalLineShifts() throws {
        let markdown = try loadFixture("long-doc-500p")
        var window = try #require(DocumentEditWindow.make(
            fullContent: markdown,
            preferredAbsoluteOffset: 0
        ))
        let startCenter = window.centerIndex
        // Jump near the end of the fixture (last chapter).
        let lines = DocumentOutlineParser.normalizeLines(markdown)
        let targetLine = max(1, lines.count - 10)
        window.focusGlobalLine(targetLine)
        #expect(window.centerIndex >= startCenter)
        #expect(window.localLine(fromGlobalLine: targetLine) != nil)
    }

    // MARK: - Helpers

    private func loadFixture(_ name: String) throws -> String {
        if let url = Bundle.module.url(forResource: name, withExtension: "md", subdirectory: "Fixtures")
            ?? Bundle.module.url(forResource: name, withExtension: "md")
        {
            return try String(contentsOf: url, encoding: .utf8)
        }
        return try loadRepoFixture(name)
    }

    /// Shared corpora live in `packages/fixtures/corpus` (SPM cannot copy them into the test bundle).
    private func loadRepoFixture(_ name: String) throws -> String {
        var dir = URL(fileURLWithPath: #filePath).deletingLastPathComponent()
        for _ in 0..<10 {
            let candidate = dir
                .appendingPathComponent("packages")
                .appendingPathComponent("fixtures")
                .appendingPathComponent("corpus")
                .appendingPathComponent("\(name).md")
            if FileManager.default.fileExists(atPath: candidate.path) {
                return try String(contentsOf: candidate, encoding: .utf8)
            }
            dir.deleteLastPathComponent()
        }
        throw FixtureError.missing(name)
    }

    private enum FixtureError: Error {
        case missing(String)
    }
}
