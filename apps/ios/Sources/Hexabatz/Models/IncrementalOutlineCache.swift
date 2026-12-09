import Foundation

/// Maintains a `DocumentOutline` while the editor content changes.
/// Always re-parses via hexabatz-core (incremental line mirror removed).
struct IncrementalOutlineCache: Equatable {
    private(set) var outline: DocumentOutline = .empty
    private var lines: [String] = []

    /// Rebuilds the cache from scratch (document load, sidebar open, edits).
    mutating func sync(full markdown: String) {
        let normalized = DocumentOutlineParser.normalizeLines(markdown)
        lines = normalized
        outline = DocumentOutlineParser.parse(markdown)
    }

    /// Applies an update when the markdown changed.
    mutating func update(from markdown: String) {
        let normalized = DocumentOutlineParser.normalizeLines(markdown)
        guard normalized != lines else { return }
        sync(full: markdown)
    }
}
