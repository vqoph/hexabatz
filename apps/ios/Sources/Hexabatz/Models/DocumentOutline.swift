import Foundation

/// Matches NestJS / shared outline heading node.
enum OutlineNodeType: String, Codable, Sendable {
    case heading
    case section
}

struct OutlineHeading: Codable, Equatable, Identifiable, Sendable {
    var type: OutlineNodeType
    var level: Int
    var title: String
    /// 1-based line number in the source markdown.
    var line: Int

    var id: String { "\(line)-\(type.rawValue)-\(title)" }
}

/// Matches NestJS `DocumentOutlineResponseDto` / shared `DocumentOutline`.
/// Note lists come from sidecar resolve (`DocumentNotes`), not the outline parser.
struct DocumentOutline: Codable, Equatable, Sendable {
    var headings: [OutlineHeading]

    static let empty = DocumentOutline(headings: [])
}
