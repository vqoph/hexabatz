import Foundation
import HexabatzCore

// MARK: - Codex (packages/core via UniFFI)
// Document order, unified views, search ids, and diff text.

extension HexabatzCoreBridge {
    // MARK: Hot-path projections (Encodable only — not full card bodies)

    /// Narrow ordering key for document / Fabula / Sjuzhet id lists.
    struct CodexOrderKey: Encodable, Equatable, Sendable {
        var id: String
        var order: Int?
        var fabulaOrder: Int?
        var layer: CodexLayer?
        var createdAt: Date

        init(card: CodexCard) {
            id = card.id
            order = card.order
            fabulaOrder = card.fabulaOrder
            layer = card.layer
            createdAt = card.createdAt
        }
    }

    /// Narrow search doc (title / body / tags / legacy kind).
    struct CodexSearchDoc: Encodable, Equatable, Sendable {
        var id: String
        var title: String
        var body: String
        var tags: [String]?
        var kind: String?

        init(card: CodexCard) {
            id = card.id
            title = card.title
            body = card.body
            tags = card.tags
            kind = card.kind
        }
    }

    // MARK: Ordering / views

    static func documentOrderIds(keys: [CodexOrderKey]) -> [String] {
        decodeRequired(
            [String].self,
            from: ffiCodexDocumentOrderIdsJson(
                keysJson: encodeRequired(keys, context: "encode codex order keys")
            ),
            context: "documentOrderIds"
        )
    }

    /// Ordered id blocks for all / Fabula / Sjuzhet views (hot-path keys only).
    static func computeCodexViews(from cards: [CodexCard]) -> CodexViews {
        decodeRequired(
            CodexViews.self,
            from: ffiCodexViewsJson(
                keysJson: encodeRequired(
                    cards.map(CodexOrderKey.init(card:)),
                    context: "encode codex order keys"
                )
            ),
            context: "codexViews"
        )
    }

    // MARK: Search / diff

    static func filterCodexCardIds(cards: [CodexCard], query: String) -> [String] {
        let docs = cards.map(CodexSearchDoc.init(card:))
        return decodeRequired(
            [String].self,
            from: ffiCodexFilterCardsJson(
                cardsJson: encodeRequired(docs, context: "encode codex search docs"),
                query: query
            ),
            context: "filterCodexCardIds"
        )
    }

    static func codexFileToDiffText(_ codex: CodexFile?) -> String {
        guard let codex else {
            return ffiCodexFileToDiffTextJson(codexJson: "null")
        }
        return ffiCodexFileToDiffTextJson(
            codexJson: encodeRequired(codex, context: "encode codex file")
        )
    }
}
