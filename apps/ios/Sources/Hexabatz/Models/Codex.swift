import Foundation

/// Narrative layer for a Codex card (`fabula` / `sjuzhet`).
enum CodexLayer: String, Codable, Equatable, Sendable, CaseIterable {
    case fabula
    case sjuzhet
}

/// Stable color token for a Codex card (not raw hex) — parity with ts-shared `CodexCardColor`.
/// Palette / validity rules come from bundled `colors.json` `_rules` via `CodexCardColors`.
enum CodexCardColor: String, Codable, Equatable, Sendable, CaseIterable, Identifiable {
    case yellow
    case cream
    case sand
    case mint
    case lavender
    case peach
    case slate
    case seafoam
    case teal
    case sage
    case sky
    case indigo
    case mist
    case coral
    case apricot
    case rose
    case terracotta
    case amber
    case blush

    var id: String { rawValue }

    /// Universal default (same token as web / ts-shared `CODEX_CARD_COLOR_YELLOW`).
    static let yellowDefault: CodexCardColor = .yellow

    static var paletteUnset: [CodexCardColor] {
        CodexCardColors.paletteTokens(for: nil)
    }

    static var paletteFabula: [CodexCardColor] {
        CodexCardColors.paletteTokens(for: .fabula)
    }

    static var paletteSjuzhet: [CodexCardColor] {
        CodexCardColors.paletteTokens(for: .sjuzhet)
    }

    /// Palette for a layer; omitted layer → unset palette.
    static func palette(for layer: CodexLayer?) -> [CodexCardColor] {
        CodexCardColors.paletteTokens(for: layer)
    }

    static func isValid(_ color: CodexCardColor?, for layer: CodexLayer?) -> Bool {
        CodexCardColors.isValid(color, for: layer)
    }

    /// Missing / unknown color → yellow default.
    static func resolve(_ color: CodexCardColor?) -> CodexCardColor {
        CodexCardColors.resolve(color)
    }

    /// After a layer change: keep the color if it belongs to the new palette; else yellow.
    static func afterLayerChange(_ color: CodexCardColor?, layer: CodexLayer?) -> CodexCardColor {
        CodexCardColors.afterLayerChange(color, layer: layer)
    }
}

/// Canvas position for a Codex card (preserved for desktop round-trip).
struct CodexCardPosition: Codable, Equatable, Sendable {
    var x: Double
    var y: Double
}

/// Single Codex card — mirrors shared `CodexCard` / NestJS `CodexCardDto`.
struct CodexCard: Codable, Equatable, Identifiable, Sendable {
    var id: String
    var title: String
    var body: String
    /// Legacy field; merged into `tags` on normalize.
    var kind: String?
    var layer: CodexLayer?
    var tags: [String]?
    /// Stable color token; omit / yellow → default post-it yellow.
    var color: CodexCardColor?
    var position: CodexCardPosition?
    var order: Int?
    /// Parallel Fabula narration sequence (author order).
    var fabulaOrder: Int?
    var createdAt: Date
    var updatedAt: Date

    init(
        id: String,
        title: String,
        body: String,
        kind: String? = nil,
        layer: CodexLayer? = nil,
        tags: [String]? = nil,
        color: CodexCardColor? = nil,
        position: CodexCardPosition? = nil,
        order: Int? = nil,
        fabulaOrder: Int? = nil,
        createdAt: Date,
        updatedAt: Date
    ) {
        self.id = id
        self.title = title
        self.body = body
        self.kind = kind
        self.layer = layer
        self.tags = tags
        self.color = color
        self.position = position
        self.order = order
        self.fabulaOrder = fabulaOrder
        self.createdAt = createdAt
        self.updatedAt = updatedAt
    }

    init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = try container.decode(String.self, forKey: .id)
        title = try container.decode(String.self, forKey: .title)
        body = try container.decode(String.self, forKey: .body)
        kind = try container.decodeIfPresent(String.self, forKey: .kind)
        layer = try container.decodeIfPresent(CodexLayer.self, forKey: .layer)
        tags = try container.decodeIfPresent([String].self, forKey: .tags)
        // Unknown tokens → nil (parity with ts-shared `normalizeCodexCard`).
        if let raw = try container.decodeIfPresent(String.self, forKey: .color) {
            color = CodexCardColor(rawValue: raw)
        } else {
            color = nil
        }
        position = try container.decodeIfPresent(CodexCardPosition.self, forKey: .position)
        order = try container.decodeIfPresent(Int.self, forKey: .order)
        fabulaOrder = try container.decodeIfPresent(Int.self, forKey: .fabulaOrder)
        createdAt = try container.decode(Date.self, forKey: .createdAt)
        updatedAt = try container.decode(Date.self, forKey: .updatedAt)
    }

    func encode(to encoder: Encoder) throws {
        var container = encoder.container(keyedBy: CodingKeys.self)
        try container.encode(id, forKey: .id)
        try container.encode(title, forKey: .title)
        try container.encode(body, forKey: .body)
        try container.encodeIfPresent(kind, forKey: .kind)
        try container.encodeIfPresent(layer, forKey: .layer)
        try container.encodeIfPresent(tags, forKey: .tags)
        try container.encodeIfPresent(color, forKey: .color)
        try container.encodeIfPresent(position, forKey: .position)
        try container.encodeIfPresent(order, forKey: .order)
        try container.encodeIfPresent(fabulaOrder, forKey: .fabulaOrder)
        try container.encode(createdAt, forKey: .createdAt)
        try container.encode(updatedAt, forKey: .updatedAt)
    }

    private enum CodingKeys: String, CodingKey {
        case id, title, body, kind, layer, tags, color, position, order, fabulaOrder
        case createdAt, updatedAt
    }

    /// True when title, body, and tags are all blank (layer / color / order alone do not count).
    var isEmptyOfContent: Bool {
        let titleBlank = title.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
        let bodyBlank = body.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
        guard titleBlank, bodyBlank else { return false }
        let kindBlank = (kind ?? "").trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
        let tagsBlank = (tags ?? []).allSatisfy {
            $0.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
        }
        return kindBlank && tagsBlank
    }
}

/// Directed relation between two Codex cards (preserved for desktop mindmap).
struct CodexRelation: Codable, Equatable, Identifiable, Sendable {
    var id: String
    var sourceId: String
    var targetId: String
    var label: String?
}

/// Full Codex document payload — mirrors shared `CodexFile` / NestJS `DocumentCodexDto`.
struct CodexFile: Codable, Equatable, Sendable {
    var cards: [CodexCard]
    var relations: [CodexRelation]

    static let empty = CodexFile(cards: [], relations: [])
}

/// Stable multi-line text for history line-diff — thin wrapper over core.
enum CodexDiffText {
    /// Missing / empty Codex → `""` so legacy snapshots and empty files compare cleanly.
    static func serialize(_ codex: CodexFile?) -> String {
        HexabatzCoreBridge.codexFileToDiffText(codex)
    }
}

/// PUT `/documents/:id/codex` body — CodexFile fields plus optional checkpoint policy.
/// `checkpointMode` is an API sibling field, not part of the CodexFile domain model.
struct PutDocumentCodexRequest: Codable, Equatable, Sendable {
    var cards: [CodexCard]
    var relations: [CodexRelation]
    var checkpointMode: CheckpointMode? = nil

    init(codex: CodexFile, checkpointMode: CheckpointMode? = nil) {
        cards = codex.cards
        relations = codex.relations
        self.checkpointMode = checkpointMode
    }

    init(cards: [CodexCard], relations: [CodexRelation], checkpointMode: CheckpointMode? = nil) {
        self.cards = cards
        self.relations = relations
        self.checkpointMode = checkpointMode
    }
}

/// Result of a versioned Codex PUT (body + new document revision from response headers).
struct PutCodexResult: Equatable, Sendable {
    var codex: CodexFile
    var revision: Int
}

/// Parses document revision from PUT success headers (`ETag` / `X-Document-Revision`).
enum DocumentRevisionHeaders {
    static func parseRevision(from response: HTTPURLResponse) -> Int? {
        if let raw = response.value(forHTTPHeaderField: "X-Document-Revision")?
            .trimmingCharacters(in: .whitespacesAndNewlines),
            let revision = Int(raw)
        {
            return revision
        }
        if let etag = response.value(forHTTPHeaderField: "ETag") {
            let trimmed = etag
                .trimmingCharacters(in: .whitespacesAndNewlines)
                .trimmingCharacters(in: CharacterSet(charactersIn: "\""))
            if let revision = Int(trimmed) {
                return revision
            }
        }
        return nil
    }
}

/// Request body for `POST /documents/:id/codex/suggest-tags`.
struct SuggestCodexTagsRequest: Codable, Equatable, Sendable {
    var cardId: String
    var title: String?
    var body: String?
    var tags: [String]?
    var kind: String?
}

/// One tag suggestion from YAKE / document corpus.
struct SuggestedCodexTag: Codable, Equatable, Sendable {
    var label: String
    var score: Double
    var fromPostIt: Bool?
    var alreadyInDocument: Bool?
}

/// Response for `POST /documents/:id/codex/suggest-tags`.
struct SuggestCodexTagsResponse: Codable, Equatable, Sendable {
    var suggestions: [SuggestedCodexTag]
}

// MARK: - Tag helpers

enum CodexTags {
    /// Trim, collapse whitespace, capitalize first character.
    static func normalizeTagLabel(_ raw: String) -> String {
        let collapsed = raw
            .trimmingCharacters(in: .whitespacesAndNewlines)
            .replacingOccurrences(of: "\\s+", with: " ", options: .regularExpression)
        guard !collapsed.isEmpty else { return "" }
        let first = collapsed.prefix(1).uppercased()
        let rest = collapsed.dropFirst()
        return first + rest
    }

    static func tagKey(_ label: String) -> String {
        normalizeTagLabel(label).lowercased()
    }

    static func dedupe(_ tags: [String]) -> [String] {
        var seen = Set<String>()
        var out: [String] = []
        for raw in tags {
            let label = normalizeTagLabel(raw)
            guard !label.isEmpty else { continue }
            let key = tagKey(label)
            guard !seen.contains(key) else { continue }
            seen.insert(key)
            out.append(label)
        }
        return out
    }

    /// Distinct tag labels across cards (includes legacy `kind`).
    static func collectDocumentTags(from cards: [CodexCard]) -> [String] {
        dedupe(cards.flatMap { card in
            (card.tags ?? []) + (card.kind.map { [$0] } ?? [])
        })
    }

    /// User-assigned / document tags — looser than keyword extraction rules (parity with ts-shared).
    static func isAssignableTagLabel(_ normalized: String) -> Bool {
        guard !normalized.isEmpty, normalized.count >= 2 else { return false }
        if normalized.range(of: "^-+$", options: .regularExpression) != nil { return false }
        if normalized.range(of: "[a-zàâäéèêëïîôùûüçœæ]", options: [.regularExpression, .caseInsensitive]) == nil {
            return false
        }
        if normalized.range(of: "^[\\W_]+$", options: .regularExpression) != nil { return false }
        return true
    }

    /// Document-wide tags first, then by descending score (parity with `orderSuggestedCodexTags`).
    static func orderSuggested(_ suggestions: [SuggestedCodexTag]) -> [SuggestedCodexTag] {
        suggestions.sorted { a, b in
            let aDoc = a.alreadyInDocument == true
            let bDoc = b.alreadyInDocument == true
            if aDoc != bDoc { return aDoc && !bDoc }
            return a.score > b.score
        }
    }

    /// Filter suggestions by substring query (parity with `filterSuggestedTags`).
    static func filterSuggested(_ suggestions: [SuggestedCodexTag], query: String) -> [SuggestedCodexTag] {
        let q = query.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        if q.isEmpty { return suggestions }
        return suggestions.filter { $0.label.lowercased().contains(q) }
    }

    /// Whether the user can add a new tag from the search query (parity with `canCreateCodexTagLabel`).
    static func canCreateTagLabel(
        query: String,
        selected: [String],
        suggestions: [SuggestedCodexTag]
    ) -> (canCreate: Bool, label: String) {
        let label = normalizeTagLabel(query)
        guard isAssignableTagLabel(label) else {
            return (false, label)
        }
        let key = tagKey(label)
        if selected.contains(where: { tagKey($0) == key }) {
            return (false, label)
        }
        if suggestions.contains(where: { tagKey($0.label) == key }) {
            return (false, label)
        }
        return (true, label)
    }

    /// Offline / API-failure fallback: other cards' tags as document suggestions.
    static func localDocumentSuggestions(
        from cards: [CodexCard],
        excluding selected: [String]
    ) -> [SuggestedCodexTag] {
        let selectedKeys = Set(selected.map(tagKey))
        let tags = collectDocumentTags(from: cards).filter { !selectedKeys.contains(tagKey($0)) }
        return orderSuggested(
            tags.map {
                SuggestedCodexTag(
                    label: $0,
                    score: 1,
                    fromPostIt: false,
                    alreadyInDocument: true
                )
            }
        )
    }

    /// Merge legacy `kind` into `tags` and drop `kind`. Unknown `color` is stripped at decode.
    static func normalizeCard(_ card: CodexCard) -> CodexCard {
        var next = card
        var extras: [String] = []
        if let kind = card.kind?.trimmingCharacters(in: .whitespacesAndNewlines), !kind.isEmpty {
            extras.append(kind)
        }
        let merged = dedupe((card.tags ?? []) + extras)
        next.kind = nil
        next.tags = merged.isEmpty ? nil : merged
        return next
    }

    static func normalizeFile(_ codex: CodexFile) -> CodexFile {
        CodexFile(
            cards: codex.cards.map(normalizeCard),
            relations: codex.relations
        )
    }
}
