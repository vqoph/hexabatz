import Foundation
import Testing
@testable import Hexabatz

@Suite("EditWindowPersistPolicy")
struct EditWindowPersistPolicyTests {
    @Test("Ignores identical local and mounted buffers")
    func ignoreIdentical() {
        #expect(
            EditWindowPersistPolicy.shouldIgnoreLocalEdit(
                localMarkdown: "hello",
                mountedMarkdown: "hello"
            )
        )
    }

    @Test("Ignores trailing whitespace drift after remount")
    func ignoreTrailingWhitespaceDrift() {
        #expect(
            EditWindowPersistPolicy.shouldIgnoreLocalEdit(
                localMarkdown: "hello\n\n",
                mountedMarkdown: "hello"
            )
        )
    }

    @Test("Ignores sharp shrink of mounted buffer (scroll truncate)")
    func ignoreMountedShrink() {
        let mounted = String(repeating: "a", count: 10_000)
        let truncated = String(repeating: "a", count: 100)
        #expect(
            EditWindowPersistPolicy.shouldIgnoreLocalEdit(
                localMarkdown: truncated,
                mountedMarkdown: mounted
            )
        )
    }

    @Test("Allows normal edits within mounted buffer")
    func allowNormalEdit() {
        let mounted = String(repeating: "a", count: 10_000)
        var edited = mounted
        edited.replaceSubrange(edited.index(edited.startIndex, offsetBy: 5000)...edited.index(edited.startIndex, offsetBy: 5002), with: "xyz")
        #expect(
            !EditWindowPersistPolicy.shouldIgnoreLocalEdit(
                localMarkdown: edited,
                mountedMarkdown: mounted
            )
        )
    }

    @Test("Rejects assembled body shrink over 25%")
    func rejectAssembledShrink() {
        let previous = String(repeating: "x", count: 10_000)
        let next = String(repeating: "x", count: 5_000)
        #expect(
            EditWindowPersistPolicy.shouldRejectAssembledBodyShrink(
                previousFull: previous,
                nextFull: next
            )
        )
    }

    @Test("Allows modest shrink from explicit delete")
    func allowModestShrink() {
        let previous = String(repeating: "x", count: 100)
        let next = String(repeating: "x", count: 90)
        #expect(
            !EditWindowPersistPolicy.shouldRejectAssembledBodyShrink(
                previousFull: previous,
                nextFull: next
            )
        )
    }

    @Test("Does not reject when previous body is empty")
    func noRejectOnEmptyPrevious() {
        #expect(
            !EditWindowPersistPolicy.shouldRejectAssembledBodyShrink(
                previousFull: "",
                nextFull: "hello"
            )
        )
    }
}
