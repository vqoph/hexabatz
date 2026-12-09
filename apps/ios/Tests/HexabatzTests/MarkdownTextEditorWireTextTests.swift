import Foundation
import Testing
@testable import Hexabatz

@Suite("MarkdownTextEditor wireText")
struct MarkdownTextEditorWireTextTests {
    @Test("Source mode is identity")
    func sourceIdentity() {
        let text = "Hello\nWorld"
        #expect(MarkdownTextEditor.wireText(from: text, mode: .source) == text)
    }

    @Test("Visual without note links skips normalize")
    func visualNoNotes() {
        let text = "Prose without citations."
        #expect(MarkdownTextEditor.wireText(from: text, mode: .visual) == text)
    }

    @Test("Visual with note links normalizes labels")
    func visualWithNotes() {
        let text = "See [(1)](note:abc) here."
        #expect(MarkdownTextEditor.wireText(from: text, mode: .visual) == "See [1](note:abc) here.")
    }
}
