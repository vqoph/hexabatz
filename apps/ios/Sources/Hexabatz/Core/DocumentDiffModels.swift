import Foundation

/// Line kind from `packages/core` document_diff JSON (`equal` | `add` | `remove`).
enum DocumentDiffLineKind: String, Codable, Equatable, Sendable {
    case equal
    case add
    case remove
}

/// Single LCS diff line — camelCase keys match web / UniFFI JSON.
struct DocumentDiffLine: Codable, Equatable, Sendable {
    var kind: DocumentDiffLineKind
    var text: String
    var leftLine: Int?
    var rightLine: Int?
}

/// Collapsed run of unchanged lines in the history viewer.
struct DocumentDiffCollapseLine: Codable, Equatable, Sendable {
    /// Always `"collapse"` in JSON.
    var kind: String
    var omittedCount: Int
}

/// Viewer row: either a diff line or a collapse marker.
enum DocumentDiffDisplayLine: Equatable, Sendable {
    case line(DocumentDiffLine)
    case collapse(DocumentDiffCollapseLine)

    var isCollapse: Bool {
        if case .collapse = self { return true }
        return false
    }
}

extension DocumentDiffDisplayLine: Codable {
    private enum CodingKeys: String, CodingKey {
        case kind
    }

    init(from decoder: Decoder) throws {
        let probe = try decoder.container(keyedBy: CodingKeys.self)
        let kind = try probe.decode(String.self, forKey: .kind)
        if kind == "collapse" {
            self = .collapse(try DocumentDiffCollapseLine(from: decoder))
        } else {
            self = .line(try DocumentDiffLine(from: decoder))
        }
    }

    func encode(to encoder: Encoder) throws {
        switch self {
        case .line(let line):
            try line.encode(to: encoder)
        case .collapse(let collapse):
            try collapse.encode(to: encoder)
        }
    }
}

/// `{ additions, deletions }` from `ffiSummarizeDiffJson`.
struct DocumentDiffSummary: Codable, Equatable, Sendable {
    var additions: Int
    var deletions: Int

    var isEmpty: Bool { additions == 0 && deletions == 0 }
}

enum DocumentDiffModels {
    static func decodeLines(from json: String) -> [DocumentDiffLine] {
        decode([DocumentDiffLine].self, from: json) ?? []
    }

    static func decodeSummary(from json: String) -> DocumentDiffSummary {
        decode(DocumentDiffSummary.self, from: json) ?? DocumentDiffSummary(additions: 0, deletions: 0)
    }

    static func decodeDisplayLines(from json: String) -> [DocumentDiffDisplayLine] {
        decode([DocumentDiffDisplayLine].self, from: json) ?? []
    }

    static func encodeLines(_ lines: [DocumentDiffLine]) -> String? {
        guard let data = try? JSONCoding.makeEncoder().encode(lines) else { return nil }
        return String(data: data, encoding: .utf8)
    }

    private static func decode<T: Decodable>(_ type: T.Type, from json: String) -> T? {
        guard let data = json.data(using: .utf8) else { return nil }
        return try? JSONCoding.makeDecoder().decode(type, from: data)
    }
}
