import Foundation

/// Local Fabula narration rules (order assignment) plus UI reorder gesture helpers.
/// Sorting / partition / view membership live in packages/core via `HexabatzCoreBridge`.
enum CodexFabulaNarration {
    static func isFabulaLayer(_ card: CodexCard) -> Bool {
        card.layer == .fabula
    }

    /// Next `fabulaOrder` for a new fabula-layer card (one past the current max, or 0).
    static func nextOrder(in cards: [CodexCard]) -> Int {
        var maxOrder = -1
        for card in cards where isFabulaLayer(card) {
            if let fo = card.fabulaOrder { maxOrder = max(maxOrder, fo) }
        }
        return maxOrder + 1
    }

    /// Reassign `fabulaOrder` 0…n-1 for fabula-layer cards only; other cards unchanged.
    /// Duplicate ids in `orderedFabulaLayerIds`: the last occurrence wins.
    /// Returns `cards` unchanged when the id list is not a permutation of current fabula-layer ids.
    static func reorder(cards: [CodexCard], orderedFabulaLayerIds: [String]) -> [CodexCard] {
        let fabula = cards.filter(isFabulaLayer)
        let fabulaIds = Set(fabula.map(\.id))
        guard orderedFabulaLayerIds.count == fabula.count else { return cards }
        guard orderedFabulaLayerIds.allSatisfy(fabulaIds.contains) else { return cards }
        // `Dictionary(uniqueKeysWithValues:)` would trap on duplicate ids.
        var orderMap: [String: Int] = [:]
        for (index, id) in orderedFabulaLayerIds.enumerated() {
            orderMap[id] = index
        }
        return cards.map { card in
            guard let next = orderMap[card.id] else { return card }
            var updated = card
            updated.fabulaOrder = next
            return updated
        }
    }

    /// Same semantics as `RangeReplaceableCollection.move(fromOffsets:toOffset:)` for fabula id lists.
    static func movingIds(_ ids: [String], fromOffsets source: IndexSet, toOffset destination: Int) -> [String] {
        var next = ids
        next.move(fromOffsets: source, toOffset: destination)
        return next
    }

    /// Swap `id` with its neighbor at `index + offset`. Returns nil when the move is out of bounds.
    static func movingId(_ id: String, in ids: [String], by offset: Int) -> [String]? {
        guard let index = ids.firstIndex(of: id) else { return nil }
        let newIndex = index + offset
        guard ids.indices.contains(newIndex) else { return nil }
        var next = ids
        next.swapAt(index, newIndex)
        return next
    }
}