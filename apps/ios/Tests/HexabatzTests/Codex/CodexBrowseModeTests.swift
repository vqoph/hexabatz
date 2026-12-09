import Foundation
import Testing
@testable import Hexabatz

@Suite("Codex browse mode")
struct CodexBrowseModeTests {
    @Test("defaultLayer matches browse mode")
    func defaultLayer() {
        #expect(CodexBrowseMode.all.defaultLayer == nil)
        #expect(CodexBrowseMode.fabulaNarration.defaultLayer == .fabula)
        #expect(CodexBrowseMode.sjuzhetNarration.defaultLayer == .sjuzhet)
    }

    @Test("emptyTitle depends on searching and mode")
    func emptyTitle() {
        #expect(CodexBrowseMode.all.emptyTitle(isSearching: true) == "No matching cards")
        #expect(CodexBrowseMode.fabulaNarration.emptyTitle(isSearching: true) == "No matching cards")
        #expect(CodexBrowseMode.sjuzhetNarration.emptyTitle(isSearching: true) == "No matching cards")

        #expect(CodexBrowseMode.all.emptyTitle(isSearching: false) == "No Codex cards yet")
        #expect(
            CodexBrowseMode.fabulaNarration.emptyTitle(isSearching: false)
                == "No Fabula narration cards"
        )
        #expect(
            CodexBrowseMode.sjuzhetNarration.emptyTitle(isSearching: false)
                == "No Sjuzhet narration cards"
        )
    }

    @Test("helpText for All is nil; fabula and sjuzhet captions match UI")
    func helpText() {
        #expect(CodexBrowseMode.all.helpText(canReorder: true, isReadOnly: false) == nil)
        #expect(CodexBrowseMode.all.helpText(canReorder: false, isReadOnly: true) == nil)

        #expect(
            CodexBrowseMode.fabulaNarration.helpText(canReorder: true, isReadOnly: false)
                == "Story order (fabula) — drag the handles to reorder."
        )
        #expect(
            CodexBrowseMode.fabulaNarration.helpText(canReorder: false, isReadOnly: true)
                == "Story order (fabula)."
        )
        #expect(
            CodexBrowseMode.fabulaNarration.helpText(canReorder: false, isReadOnly: false)
                == "Story order (fabula). Clear search to reorder."
        )

        #expect(
            CodexBrowseMode.sjuzhetNarration.helpText(canReorder: false, isReadOnly: false)
                == "How the story is told (sjuzhet)."
        )
        #expect(
            CodexBrowseMode.sjuzhetNarration.helpText(canReorder: true, isReadOnly: true)
                == "How the story is told (sjuzhet)."
        )
    }
}
