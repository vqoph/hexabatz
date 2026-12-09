import Foundation
import Testing
@testable import Hexabatz

@Suite("CodexFabulaNarration")
struct CodexFabulaNarrationTests {
    private let epoch = Date(timeIntervalSince1970: 0)

    private func card(
        id: String,
        layer: CodexLayer? = nil,
        fabulaOrder: Int? = nil
    ) -> CodexCard {
        CodexCard(
            id: id,
            title: "",
            body: "",
            layer: layer,
            fabulaOrder: fabulaOrder,
            createdAt: epoch,
            updatedAt: epoch
        )
    }

    @Test("nextOrder is one past the highest fabula-layer fabulaOrder")
    func nextOrder() {
        #expect(CodexFabulaNarration.nextOrder(in: []) == 0)
        #expect(
            CodexFabulaNarration.nextOrder(in: [
                card(id: "a", layer: .fabula),
                card(id: "b", layer: .fabula),
            ]) == 0
        )
        #expect(
            CodexFabulaNarration.nextOrder(in: [
                card(id: "a", layer: .fabula, fabulaOrder: 0),
                card(id: "b", layer: .fabula, fabulaOrder: 4),
                card(id: "s", layer: .sjuzhet, fabulaOrder: 9),
            ]) == 5
        )
    }

    @Test("reorder rewrites fabulaOrder; duplicate ids are last-wins")
    func reorderLastWins() {
        let cards = [
            card(id: "a", layer: .fabula, fabulaOrder: 0),
            card(id: "b", layer: .fabula, fabulaOrder: 1),
        ]
        let reordered = CodexFabulaNarration.reorder(
            cards: cards,
            orderedFabulaLayerIds: ["a", "a"]
        )
        #expect(reordered[0].fabulaOrder == 1)
        #expect(reordered[1].fabulaOrder == 1)
    }

    @Test("movingIds mirrors List onMove")
    func movingIds() {
        let moved = CodexFabulaNarration.movingIds(
            ["a", "b", "c"],
            fromOffsets: IndexSet(integer: 0),
            toOffset: 3
        )
        #expect(moved == ["b", "c", "a"])
    }

    @Test("movingId swaps with neighbor or returns nil")
    func movingId() {
        #expect(CodexFabulaNarration.movingId("a", in: ["a", "b", "c"], by: 1) == ["b", "a", "c"])
        #expect(CodexFabulaNarration.movingId("c", in: ["a", "b", "c"], by: -1) == ["a", "c", "b"])
        #expect(CodexFabulaNarration.movingId("a", in: ["a", "b", "c"], by: -1) == nil)
        #expect(CodexFabulaNarration.movingId("c", in: ["a", "b", "c"], by: 1) == nil)
        #expect(CodexFabulaNarration.movingId("x", in: ["a", "b"], by: 1) == nil)
    }
}
