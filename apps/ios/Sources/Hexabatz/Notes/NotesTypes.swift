import Foundation

struct NoteScope: Equatable, Sendable, Codable {
    enum Kind: String, Equatable, Sendable, Codable {
        case document
        case chapter
    }

    var type: Kind
    var chapterLine: Int?
    var chapterTitle: String?

    static var document: NoteScope {
        NoteScope(type: .document)
    }

    static func chapter(line: Int, title: String) -> NoteScope {
        NoteScope(type: .chapter, chapterLine: line, chapterTitle: title)
    }

    enum CodingKeys: String, CodingKey {
        case type
        case chapterLine
        case chapterTitle
    }

    init(type: Kind, chapterLine: Int? = nil, chapterTitle: String? = nil) {
        self.type = type
        self.chapterLine = chapterLine
        self.chapterTitle = chapterTitle
    }

    init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        type = try container.decode(Kind.self, forKey: .type)
        switch type {
        case .document:
            chapterLine = nil
            chapterTitle = nil
        case .chapter:
            chapterLine = try container.decode(Int.self, forKey: .chapterLine)
            chapterTitle = try container.decode(String.self, forKey: .chapterTitle)
        }
    }

    func encode(to encoder: Encoder) throws {
        var container = encoder.container(keyedBy: CodingKeys.self)
        try container.encode(type, forKey: .type)
        if type == .chapter {
            try container.encodeIfPresent(chapterLine, forKey: .chapterLine)
            try container.encodeIfPresent(chapterTitle, forKey: .chapterTitle)
        }
    }
}

struct DocumentChapter: Equatable, Sendable {
    var line: Int
    var title: String
}

struct ParsedNoteLink: Equatable, Sendable {
    var noteId: String
    var line: Int
    var label: String
    var start: Int
    var end: Int
}

struct ResolvedDocumentNote: Codable, Equatable, Identifiable, Sendable {
    var id: String
    var body: String
    var createdAt: Date
    var updatedAt: Date
    var isLinked: Bool
    var displayNumber: Int?
    var scope: NoteScope
    var linkLines: [Int]

    init(from note: DocumentNote, isLinked: Bool, scope: NoteScope, linkLines: [Int], displayNumber: Int? = nil) {
        self.id = note.id
        self.body = note.body
        self.createdAt = note.createdAt
        self.updatedAt = note.updatedAt
        self.isLinked = isLinked
        self.displayNumber = displayNumber
        self.scope = scope
        self.linkLines = linkLines
    }
}

struct ResolvedNotesGroup: Codable, Equatable, Sendable {
    var scope: NoteScope
    var cited: [ResolvedDocumentNote]
}

struct ResolvedNotesResult: Codable, Equatable, Sendable {
    var groups: [ResolvedNotesGroup]
    var notes: [ResolvedDocumentNote]

    static let empty = ResolvedNotesResult(groups: [], notes: [])
}
