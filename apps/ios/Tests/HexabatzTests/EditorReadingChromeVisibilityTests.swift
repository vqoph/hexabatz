import Testing
@testable import Hexabatz

@Suite("EditorReadingChromeVisibility")
struct EditorReadingChromeVisibilityTests {
    @Test("edit mode always shows nav")
    func editAlwaysVisible() {
        #expect(
            EditorReadingChromeVisibility.isNavVisible(
                mode: .edit,
                isFindOpen: false,
                isAtTop: false,
                scrollDirection: .down,
                currentlyVisible: false
            ) == true
        )
    }

    @Test("find bar forces nav visible in view mode")
    func findForcesVisible() {
        #expect(
            EditorReadingChromeVisibility.isNavVisible(
                mode: .view,
                isFindOpen: true,
                isAtTop: false,
                scrollDirection: .down,
                currentlyVisible: false
            ) == true
        )
    }

    @Test("at top shows nav in view mode")
    func atTopShows() {
        #expect(
            EditorReadingChromeVisibility.isNavVisible(
                mode: .view,
                isFindOpen: false,
                isAtTop: true,
                scrollDirection: nil,
                currentlyVisible: false
            ) == true
        )
    }

    @Test("scroll down hides nav in view mode")
    func scrollDownHides() {
        #expect(
            EditorReadingChromeVisibility.isNavVisible(
                mode: .view,
                isFindOpen: false,
                isAtTop: false,
                scrollDirection: .down,
                currentlyVisible: true
            ) == false
        )
    }

    @Test("scroll up shows nav in view mode")
    func scrollUpShows() {
        #expect(
            EditorReadingChromeVisibility.isNavVisible(
                mode: .view,
                isFindOpen: false,
                isAtTop: false,
                scrollDirection: .up,
                currentlyVisible: false
            ) == true
        )
    }

    @Test("idle keeps current visibility in view mode")
    func idleKeepsState() {
        #expect(
            EditorReadingChromeVisibility.isNavVisible(
                mode: .view,
                isFindOpen: false,
                isAtTop: false,
                scrollDirection: nil,
                currentlyVisible: true
            ) == true
        )
        #expect(
            EditorReadingChromeVisibility.isNavVisible(
                mode: .view,
                isFindOpen: false,
                isAtTop: false,
                scrollDirection: nil,
                currentlyVisible: false
            ) == false
        )
    }

    @Test("edit ignores scroll-down hide")
    func editIgnoresScrollDown() {
        #expect(
            EditorReadingChromeVisibility.isNavVisible(
                mode: .edit,
                isFindOpen: false,
                isAtTop: false,
                scrollDirection: .down,
                currentlyVisible: true
            ) == true
        )
    }
}
