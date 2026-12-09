import Foundation
import Observation
import UIKit

@Observable
@MainActor
final class DocumentFindController {
    var isOpen = false
    var showReplace = false
    var query = ""
    var replacement = ""
    var caseSensitive = false
    // Not `private(set)`: setters must be reachable from +Scanning / +Replace (other files).
    var matches: [DocumentFindMatch] = []
    var activeIndex = 0
    /// True while a debounced / in-flight scan is pending or running.
    var isSearching = false
    /// True only when every phase scheduled for the current generation has finished.
    var isSearchComplete = true
    /// Scope of the current / last scan — drives phase loading labels.
    var scanScope: DocumentFindScanScope = .full

    var onApplyMarkdown: ((String) -> Void)?
    var onRevealMatch: ((DocumentFindMatch) -> Void)?
    var onClearHighlights: (() -> Void)?
    /// Live editor selection text for seeding find-on-open (nil / empty → keep query).
    @ObservationIgnored
    var selectionTextProvider: () -> String? = { nil }

    @ObservationIgnored
    var scanSourceProvider: () -> DocumentFindScanSource = {
        .fullDocument("")
    }
    /// Full document body for progressive full scan / full-scope replace.
    @ObservationIgnored
    var fullMarkdownProvider: () -> String = { "" }
    @ObservationIgnored
    var refreshTask: Task<Void, Never>?
    /// Monotonic token so stale background scans are ignored.
    @ObservationIgnored
    var refreshGeneration: UInt64 = 0

    /// Short debounce → mounted / full single-slice scan.
    static let mountedDebounceNanoseconds: UInt64 = 250_000_000
    /// Long debounce → progressive full scan (edit-window + multi-slice only).
    static let fullDebounceNanoseconds: UInt64 = 700_000_000

    /// Full-document scan source (tests / short docs without an edit window).
    func bindMarkdownProvider(_ provider: @escaping () -> String) {
        scanSourceProvider = { .fullDocument(provider()) }
        fullMarkdownProvider = provider
    }

    /// Prefer this when the editor may use a sliding edit window.
    func bindScanSource(_ provider: @escaping () -> DocumentFindScanSource) {
        scanSourceProvider = provider
    }

    func bindFullMarkdownProvider(_ provider: @escaping () -> String) {
        fullMarkdownProvider = provider
    }

    /// Wires scan / full-doc / replace apply to a document editor.
    /// Reveal stays on `onRevealMatch` (DualMode → `prepareWindowFocus`).
    func bindEditor(_ editor: DocumentEditorController) {
        bindScanSource { [editor] in
            // Long docs: scan only the mounted edit-window slice so UniFFI never indexes
            // hundreds of pages on every keystroke. Short docs: full-document find as before.
            if editor.isEditWindowActive {
                return .mounted(
                    markdown: editor.displayMarkdown,
                    absoluteOffsetFromLocal: { editor.absoluteOffset(fromLocal: $0) }
                )
            }
            return .fullDocument(editor.getMarkdown())
        }
        bindFullMarkdownProvider { [editor] in
            editor.getMarkdown()
        }
        // Replace runs only when search is complete; matches are absolute → full document.
        onApplyMarkdown = { [editor] markdown in
            editor.setFullDocumentMarkdown(markdown)
        }
        selectionTextProvider = { [editor] in
            editor.selectedTextForFind()
        }
    }

    func openFind(showReplace: Bool = false) {
        // Chrome Find / reopen must not collapse an already-open replace panel.
        self.showReplace = showReplace || self.showReplace
        if let selected = selectionTextProvider(), !selected.isEmpty {
            query = selected
        }
        isOpen = true
        refreshMatches()
    }

    func setShowReplace(_ showReplace: Bool) {
        self.showReplace = showReplace
    }

    func closeFind() {
        refreshTask?.cancel()
        refreshTask = nil
        refreshGeneration &+= 1
        isSearching = false
        isSearchComplete = true
        isOpen = false
        showReplace = false
        query = ""
        replacement = ""
        matches = []
        activeIndex = 0
        scanScope = .full
        onClearHighlights?()
    }

    func goToNext() {
        guard !matches.isEmpty else { return }
        activeIndex = (activeIndex + 1) % matches.count
        revealActiveMatch()
    }

    func goToPrevious() {
        guard !matches.isEmpty else { return }
        activeIndex = (activeIndex - 1 + matches.count) % matches.count
        revealActiveMatch()
    }
}
