import Foundation
import Testing
@testable import Hexabatz

@Suite("Codex Codable")
struct CodexCodingTests {
    @Test("CodexFile round-trips cards, relations, position, and order")
    func codexFileRoundTrip() throws {
        let created = Date(timeIntervalSince1970: 1_700_000_000)
        let updated = Date(timeIntervalSince1970: 1_700_000_500)
        let file = CodexFile(
            cards: [
                CodexCard(
                    id: "card-1",
                    title: "Hero",
                    body: "Origin story",
                    kind: nil,
                    layer: .fabula,
                    tags: ["Protagonist", "Arc"],
                    position: CodexCardPosition(x: 12.5, y: -3),
                    order: 2,
                    createdAt: created,
                    updatedAt: updated
                ),
            ],
            relations: [
                CodexRelation(
                    id: "rel-1",
                    sourceId: "card-1",
                    targetId: "card-2",
                    label: "mentions"
                ),
            ]
        )

        let data = try JSONCoding.makeEncoder().encode(file)
        let decoded = try JSONCoding.makeDecoder().decode(CodexFile.self, from: data)

        #expect(decoded.cards.count == 1)
        #expect(decoded.cards[0].id == "card-1")
        #expect(decoded.cards[0].title == "Hero")
        #expect(decoded.cards[0].body == "Origin story")
        #expect(decoded.cards[0].layer == .fabula)
        #expect(decoded.cards[0].tags == ["Protagonist", "Arc"])
        #expect(decoded.cards[0].position?.x == 12.5)
        #expect(decoded.cards[0].position?.y == -3)
        #expect(decoded.cards[0].order == 2)
        #expect(decoded.relations.count == 1)
        #expect(decoded.relations[0].id == "rel-1")
        #expect(decoded.relations[0].label == "mentions")

        let object = try JSONSerialization.jsonObject(with: data) as? [String: Any]
        let cards = object?["cards"] as? [[String: Any]]
        #expect(cards?[0]["createdAt"] as? String != nil)
        #expect((cards?[0]["position"] as? [String: Any])?["x"] as? Double == 12.5)
    }

    @Test("CodexCard color Codable round-trips and strips unknown tokens")
    func colorRoundTripAndNormalize() throws {
        let created = Date(timeIntervalSince1970: 1_700_000_000)
        let updated = Date(timeIntervalSince1970: 1_700_000_500)
        let file = CodexFile(
            cards: [
                CodexCard(
                    id: "card-color",
                    title: "Tinted",
                    body: "Note",
                    layer: .fabula,
                    tags: ["Plot"],
                    color: .indigo,
                    order: 1,
                    createdAt: created,
                    updatedAt: updated
                ),
            ],
            relations: []
        )

        let data = try JSONCoding.makeEncoder().encode(file)
        let decoded = try JSONCoding.makeDecoder().decode(CodexFile.self, from: data)
        #expect(decoded.cards[0].color == .indigo)

        let object = try JSONSerialization.jsonObject(with: data) as? [String: Any]
        let cards = object?["cards"] as? [[String: Any]]
        #expect(cards?[0]["color"] as? String == "indigo")

        let unknownJSON = Data(
            """
            {
              "cards": [
                {
                  "id": "c-unknown",
                  "title": "X",
                  "body": "Y",
                  "color": "neon",
                  "createdAt": "2024-01-01T00:00:00.000Z",
                  "updatedAt": "2024-01-01T00:00:00.000Z"
                }
              ],
              "relations": []
            }
            """.utf8
        )
        let unknownDecoded = try JSONCoding.makeDecoder().decode(CodexFile.self, from: unknownJSON)
        #expect(unknownDecoded.cards[0].color == nil)
        #expect(CodexTags.normalizeCard(unknownDecoded.cards[0]).color == nil)
    }

    @Test("isEmptyOfContent ignores color / layer / order")
    func emptyIgnoresColor() {
        let emptyWithColor = CodexCard(
            id: "empty",
            title: "  ",
            body: "\n",
            layer: .sjuzhet,
            color: .coral,
            createdAt: .distantPast,
            updatedAt: .distantPast
        )
        #expect(emptyWithColor.isEmptyOfContent)

        let withTitle = CodexCard(
            id: "filled",
            title: "Note",
            body: "",
            color: .mint,
            createdAt: .distantPast,
            updatedAt: .distantPast
        )
        #expect(!withTitle.isEmptyOfContent)
    }

    @Test("normalizeTagLabel collapses whitespace and capitalizes")
    func normalizeTagLabel() {
        #expect(CodexTags.normalizeTagLabel("  hero   arc ") == "Hero arc")
        #expect(CodexTags.normalizeTagLabel("   ") == "")
        #expect(CodexTags.normalizeTagLabel("already") == "Already")
    }

    @Test("dedupe merges case-insensitively and drops empty")
    func dedupeTags() {
        #expect(CodexTags.dedupe(["Hero", "hero", "  ", "Arc", "arc "]) == ["Hero", "Arc"])
    }

    @Test("normalizeCard merges legacy kind into tags and drops kind")
    func normalizeCardMergesKind() {
        let card = CodexCard(
            id: "c1",
            title: "T",
            body: "B",
            kind: "legacy",
            layer: .sjuzhet,
            tags: ["Legacy", "Other"],
            position: CodexCardPosition(x: 1, y: 2),
            order: 0,
            createdAt: Date(timeIntervalSince1970: 1),
            updatedAt: Date(timeIntervalSince1970: 2)
        )
        let normalized = CodexTags.normalizeCard(card)
        #expect(normalized.kind == nil)
        #expect(normalized.tags == ["Legacy", "Other"])
        #expect(normalized.position?.x == 1)
        #expect(normalized.layer == .sjuzhet)
    }

    @Test("orderSuggested puts document tags first then higher score")
    func orderSuggested() {
        let ordered = CodexTags.orderSuggested([
            SuggestedCodexTag(label: "Keyword", score: 9, fromPostIt: true, alreadyInDocument: false),
            SuggestedCodexTag(label: "DocLow", score: 1, fromPostIt: false, alreadyInDocument: true),
            SuggestedCodexTag(label: "DocHigh", score: 5, fromPostIt: false, alreadyInDocument: true),
            SuggestedCodexTag(label: "KeywordLow", score: 2, fromPostIt: false, alreadyInDocument: false),
        ])
        #expect(ordered.map(\.label) == ["DocHigh", "DocLow", "Keyword", "KeywordLow"])
    }

    @Test("filterSuggested matches substring case-insensitively")
    func filterSuggested() {
        let items = [
            SuggestedCodexTag(label: "Protagonist", score: 1, alreadyInDocument: true),
            SuggestedCodexTag(label: "Arc", score: 1, alreadyInDocument: false),
        ]
        #expect(CodexTags.filterSuggested(items, query: "pro").map(\.label) == ["Protagonist"])
        #expect(CodexTags.filterSuggested(items, query: "  ").count == 2)
    }

    @Test("canCreateTagLabel mirrors web assignable rules")
    func canCreateTagLabel() {
        let suggestions = [
            SuggestedCodexTag(label: "Hero", score: 1, alreadyInDocument: true),
        ]
        let create = CodexTags.canCreateTagLabel(
            query: "  villain  ",
            selected: ["Sidekick"],
            suggestions: suggestions
        )
        #expect(create.canCreate)
        #expect(create.label == "Villain")

        #expect(
            !CodexTags.canCreateTagLabel(query: "hero", selected: [], suggestions: suggestions).canCreate
        )
        #expect(
            !CodexTags.canCreateTagLabel(query: "sidekick", selected: ["Sidekick"], suggestions: []).canCreate
        )
        #expect(!CodexTags.canCreateTagLabel(query: "-", selected: [], suggestions: []).canCreate)
        #expect(!CodexTags.canCreateTagLabel(query: "a", selected: [], suggestions: []).canCreate)
    }

    @Test("localDocumentSuggestions excludes selected and marks alreadyInDocument")
    func localDocumentSuggestions() {
        let cards = [
            CodexCard(
                id: "a",
                title: "A",
                body: "",
                kind: nil,
                layer: nil,
                tags: ["Hero", "Plot"],
                position: nil,
                order: nil,
                createdAt: .distantPast,
                updatedAt: .distantPast
            ),
            CodexCard(
                id: "b",
                title: "B",
                body: "",
                kind: "Theme",
                layer: nil,
                tags: nil,
                position: nil,
                order: nil,
                createdAt: .distantPast,
                updatedAt: .distantPast
            ),
        ]
        let suggestions = CodexTags.localDocumentSuggestions(from: cards, excluding: ["hero"])
        #expect(Set(suggestions.map(\.label)) == Set(["Plot", "Theme"]))
        #expect(suggestions.allSatisfy { $0.alreadyInDocument == true })
    }

    @Test("SuggestCodexTagsResponse decodes camelCase API payload")
    func suggestTagsResponseDecoding() throws {
        let json = Data(
            """
            {
              "suggestions": [
                {
                  "label": "Hero",
                  "score": 2.5,
                  "fromPostIt": true,
                  "alreadyInDocument": false
                }
              ]
            }
            """.utf8
        )
        let decoded = try JSONCoding.makeDecoder().decode(SuggestCodexTagsResponse.self, from: json)
        #expect(decoded.suggestions.count == 1)
        #expect(decoded.suggestions[0].label == "Hero")
        #expect(decoded.suggestions[0].score == 2.5)
        #expect(decoded.suggestions[0].fromPostIt == true)
        #expect(decoded.suggestions[0].alreadyInDocument == false)
    }

    @Test("order key projection encodes without title/body")
    func orderKeyProjectionOmitsBody() throws {
        let card = CodexCard(
            id: "c1",
            title: "Secret title",
            body: "Secret body",
            layer: .fabula,
            order: 2,
            fabulaOrder: 1,
            createdAt: Date(timeIntervalSince1970: 1),
            updatedAt: Date(timeIntervalSince1970: 2)
        )
        let key = HexabatzCoreBridge.CodexOrderKey(card: card)
        let data = try JSONCoding.makeEncoder().encode(key)
        let object = try JSONSerialization.jsonObject(with: data) as? [String: Any]
        #expect(object?["id"] as? String == "c1")
        #expect(object?["order"] as? Int == 2)
        #expect(object?["fabulaOrder"] as? Int == 1)
        #expect(object?["layer"] as? String == "fabula")
        #expect(object?["title"] == nil)
        #expect(object?["body"] == nil)
    }
}
