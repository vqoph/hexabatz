import Foundation

/// Per-document editor toolbar addons — matches NestJS / ts-shared `DocumentEditorAddons`.
struct DocumentEditorAddons: Codable, Equatable, Sendable {
    var math: Bool

    static let `default` = DocumentEditorAddons(math: false)

    init(math: Bool = false) {
        self.math = math
    }

    init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        math = try container.decodeIfPresent(Bool.self, forKey: .math) ?? false
    }

    static func resolve(_ value: DocumentEditorAddons?) -> DocumentEditorAddons {
        value ?? .default
    }

    static func resolve(json: String?) -> DocumentEditorAddons {
        guard let json, let data = json.data(using: .utf8) else {
            return .default
        }
        guard let decoded = try? JSONCoding.makeDecoder().decode(DocumentEditorAddons.self, from: data) else {
            return .default
        }
        return decoded
    }

    var jsonStorageValue: String {
        let data = try! JSONCoding.makeEncoder().encode(self)
        return String(decoding: data, as: UTF8.self)
    }
}
