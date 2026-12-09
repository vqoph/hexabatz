import Foundation
import Testing
@testable import Hexabatz

@Suite("MarkdownInputRules")
struct MarkdownInputRulesTests {
    @Test("space after --- rewrites to canonical em dash prefix")
    func spaceAfterAsciiDialoguePrefix() {
        let text = "---"
        let range = NSRange(location: 3, length: 0)
        let result = MarkdownInputRules.transform(text: text, range: range, replacement: " ")
        #expect(result?.newText == "— ")
        #expect(result?.newSelectedRange == NSRange(location: 2, length: 0))
    }

    @Test("space after em dash canonicalizes to — ")
    func spaceAfterEmDashPrefix() {
        let text = "—"
        let range = NSRange(location: 1, length: 0)
        let result = MarkdownInputRules.transform(text: text, range: range, replacement: " ")
        #expect(result?.newText == "— ")
        #expect(result?.newSelectedRange == NSRange(location: 2, length: 0))
    }

    @Test("space after --- mid-line does not rewrite")
    func spaceAfterAsciiDialogueMidLine() {
        let text = "foo ---"
        let range = NSRange(location: 7, length: 0)
        let result = MarkdownInputRules.transform(text: text, range: range, replacement: " ")
        #expect(result == nil)
    }

    @Test("enter on dialogue line does not auto-continue prefix")
    func enterOnDialogueDoesNotContinue() {
        let text = "— Hello"
        let range = NSRange(location: (text as NSString).length, length: 0)
        let result = MarkdownInputRules.transform(text: text, range: range, replacement: "\n")
        #expect(result == nil)
    }

    @Test("enter on empty dialogue line exits to paragraph")
    func enterOnEmptyDialogueExits() {
        let text = "— "
        let range = NSRange(location: 2, length: 0)
        let result = MarkdownInputRules.transform(text: text, range: range, replacement: "\n")
        #expect(result == nil)
    }

    @Test("enter on bullet line continues list marker")
    func enterContinuesBulletList() {
        let text = "- Item"
        let range = NSRange(location: (text as NSString).length, length: 0)
        let result = MarkdownInputRules.transform(text: text, range: range, replacement: "\n")
        #expect(result?.newText == "- Item\n- ")
        #expect(result?.newSelectedRange == NSRange(location: (result!.newText as NSString).length, length: 0))
    }

    @Test("enter on empty bullet line exits list")
    func enterOnEmptyBulletExits() {
        let text = "- "
        let range = NSRange(location: 2, length: 0)
        let result = MarkdownInputRules.transform(text: text, range: range, replacement: "\n")
        #expect(result == nil)
    }
}
