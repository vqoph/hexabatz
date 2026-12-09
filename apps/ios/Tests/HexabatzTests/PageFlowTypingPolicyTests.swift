import Foundation
import Testing
@testable import Hexabatz

@Suite("PageFlowTypingPolicy")
struct PageFlowTypingPolicyTests {
    @Test("Focused typing skips folio work until blur")
    func focusedSkipsFolioWork() {
        #expect(PageFlowTypingPolicy.debouncedAction(isFirstResponder: true) == .none)
        #expect(
            PageFlowTypingPolicy.debouncedAction(isFirstResponder: true, kind: .typing)
                == .none
        )
    }

    @Test("Unfocused debounce paginates immediately")
    func unfocusedPaginate() {
        #expect(PageFlowTypingPolicy.debouncedAction(isFirstResponder: false) == .paginate)
    }

    @Test("Structural remount paginates even while focused")
    func remountPaginatesWhileFocused() {
        #expect(
            PageFlowTypingPolicy.debouncedAction(isFirstResponder: true, kind: .remount)
                == .paginate
        )
    }

    @Test("Detects edit-window-sized content replaces as remounts")
    func structuralRemountHeuristic() {
        #expect(PageFlowTypingPolicy.isStructuralDocRemount(prevContentSize: 12_000, nextContentSize: 11_500))
        #expect(!PageFlowTypingPolicy.isStructuralDocRemount(prevContentSize: 100, nextContentSize: 105))
    }

    @Test("Idle full paginate while focused is suppressed")
    func noIdleFullPaginateWhileFocused() {
        #expect(PageFlowTypingPolicy.allowsIdleFullPaginateWhileFocused == false)
    }

    @Test("Focused typing debounce is slower than unfocused")
    func focusedDebounceSlower() {
        #expect(
            PageFlowTypingPolicy.typingDebounceNanoseconds(isFirstResponder: true)
                > PageFlowTypingPolicy.typingDebounceNanoseconds(isFirstResponder: false)
        )
    }

    @Test("Throttles folio remap while focused until the minimum interval elapses")
    func throttleRemapWhileFocused() {
        #expect(
            PageFlowTypingPolicy.shouldThrottleRemapWhileFocused(
                isFirstResponder: true,
                nanosecondsSinceLastRemap: 500_000_000
            )
        )
        #expect(
            !PageFlowTypingPolicy.shouldThrottleRemapWhileFocused(
                isFirstResponder: true,
                nanosecondsSinceLastRemap: 2_000_000_000
            )
        )
        #expect(
            !PageFlowTypingPolicy.shouldThrottleRemapWhileFocused(
                isFirstResponder: false,
                nanosecondsSinceLastRemap: 100_000_000
            )
        )
    }
}
