import Foundation

enum ScopeForLine {
    /// Map a 1-based line number to document or chapter scope.
    static func scope(forLine line: Int, chapters: [DocumentChapter]) -> NoteScope {
        guard let first = chapters.first else {
            return .document
        }

        if line < first.line {
            return .document
        }

        for chapter in chapters.reversed() {
            if line >= chapter.line {
                return .chapter(line: chapter.line, title: chapter.title)
            }
        }

        return .document
    }

    static func scopeKey(_ scope: NoteScope) -> String {
        switch scope.type {
        case .document:
            return "document"
        case .chapter:
            return "chapter:\(scope.chapterLine ?? 0)"
        }
    }

    static func scopesEqual(_ a: NoteScope, _ b: NoteScope) -> Bool {
        scopeKey(a) == scopeKey(b)
    }
}
