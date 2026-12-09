import Foundation
import Testing
@testable import Hexabatz

@Suite("MarkdownPlainPreview")
struct MarkdownPlainPreviewTests {
    @Test("strips emphasis links and line-start markers")
    func stripsCommonMarkdown() {
        let input = "# Title\n\nThis has **bold** and *italic*. See [docs](https://example.com)."
        #expect(
            MarkdownPlainPreview.toPlainPreview(input)
                == "Title This has bold and italic. See docs."
        )
    }

    @Test("strips mid-string ATX markers from collapsed API excerpts")
    func stripsCollapsedAtx() {
        let input =
            "# Title ## Section This has **bold** and *italic*. See [docs](https://example.com)."
        #expect(
            MarkdownPlainPreview.toPlainPreview(input)
                == "Title Section This has bold and italic. See docs."
        )
    }

    @Test("preserving newlines keeps thumbnail line breaks")
    func preservesNewlines() {
        let input = "# Title\n\nThis has **bold**."
        #expect(
            MarkdownPlainPreview.toPlainPreview(input, collapseWhitespace: false)
                == "Title\n\nThis has bold."
        )
    }

    @Test("note links keep label text in previews")
    func stripsNoteLinkTargets() {
        let input = "See [1](note:note-a) and [docs](https://example.com)."
        #expect(
            MarkdownPlainPreview.toPlainPreview(input)
                == "See 1 and docs."
        )
    }

    @Test("strips em-dash and --- dialogue prefixes")
    func stripsDialoguePrefixes() {
        #expect(
            MarkdownPlainPreview.toPlainPreview("— Who is there?\n\n--- A friend.")
                == "Who is there? A friend."
        )
    }
}
