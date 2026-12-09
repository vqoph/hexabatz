import Foundation
import Testing
@testable import Hexabatz

@Suite("EditorStore Codex")
@MainActor
struct EditorStoreCodexTests {
    @Test("CRUD creates, updates waterfall fields, and preserves relations/position")
    func crudPreservesLayoutFields() async throws {
        let store = EditorStore()
        store.documentId = "doc-codex-crud"
        store.applyMetadata(
            title: "Draft",
            author: nil,
            language: "en",
            documentType: "publication",
            typography: DocumentTypography.default.rawValue,
            pageLayout: .default,
            editorAddons: .default
        )

        // Seed a card with desktop layout fields.
        let created = Date(timeIntervalSince1970: 1_700_000_000)
        store.codex = CodexFile(
            cards: [
                CodexCard(
                    id: "seed",
                    title: "Old",
                    body: "Old body",
                    layer: .fabula,
                    tags: ["A"],
                    position: CodexCardPosition(x: 40, y: 80),
                    order: 3,
                    createdAt: created,
                    updatedAt: created
                ),
            ],
            relations: [
                CodexRelation(id: "rel", sourceId: "seed", targetId: "other", label: "edge"),
            ]
        )
        store.lastSavedCodex = store.codex

        store.updateCodexCard(
            id: "seed",
            patch: CodexCardPatch(title: "New", body: "New body", tags: ["B", "C"])
        )

        let card = store.codex.cards.first { $0.id == "seed" }
        #expect(card?.title == "New")
        #expect(card?.body == "New body")
        #expect(card?.tags == ["B", "C"])
        #expect(card?.position?.x == 40)
        #expect(card?.position?.y == 80)
        #expect(card?.order == 3)
        #expect(card?.layer == .fabula)
        #expect(store.codex.relations.map(\.id) == ["rel"])
        #expect(store.hasUnsavedCodexChanges)

        let newId = store.createCodexCard()
        #expect(newId != nil)
        #expect(store.codex.cards.count == 2)
        #expect(store.activeCodexCardId == newId)
        let createdCard = store.codex.cards.first { $0.id == newId }
        #expect(createdCard?.layer == nil)
        #expect(createdCard?.fabulaOrder == nil)

        store.deleteCodexCard(id: "seed")
        #expect(store.codex.cards.map(\.id) == [newId!])
        #expect(store.codex.relations.isEmpty) // relation to deleted card removed
    }

    @Test("closeCodexCard deletes empty cards including layer-only defaults")
    func closeDeletesEmptyCards() {
        let store = EditorStore()
        store.documentId = "doc-codex-empty-close"
        store.applyMetadata(
            title: "Draft",
            author: nil,
            language: "en",
            documentType: "publication",
            typography: DocumentTypography.default.rawValue,
            pageLayout: .default,
            editorAddons: .default
        )

        let emptyId = store.createCodexCard(defaultLayer: .fabula)
        #expect(emptyId != nil)
        #expect(store.codex.cards.count == 1)
        store.closeCodexCard()
        #expect(store.codex.cards.isEmpty)
        #expect(store.activeCodexCardId == nil)

        let keptId = store.createCodexCard()
        #expect(keptId != nil)
        store.updateCodexCard(id: keptId!, patch: CodexCardPatch(title: "Keep me"))
        store.closeCodexCard()
        #expect(store.codex.cards.map(\.id) == [keptId!])
        #expect(store.activeCodexCardId == nil)

        store.openCodexCard(id: keptId!)
        store.closeCodexPanel()
        #expect(store.codex.cards.map(\.id) == [keptId!])
        #expect(!store.isCodexPanelPresented)
        #expect(store.activeCodexCardId == nil)
    }

    @Test("updateCodexCard patches color and resets invalid color on layer change")
    func patchColorAndLayerReset() {
        let store = EditorStore()
        store.documentId = "doc-codex-color"
        store.applyMetadata(
            title: "Draft",
            author: nil,
            language: "en",
            documentType: "publication",
            typography: DocumentTypography.default.rawValue,
            pageLayout: .default,
            editorAddons: .default
        )

        let now = Date(timeIntervalSince1970: 1_700_000_000)
        store.codex = CodexFile(
            cards: [
                CodexCard(
                    id: "seed",
                    title: "Note",
                    body: "Body",
                    layer: nil,
                    color: .cream,
                    order: 0,
                    createdAt: now,
                    updatedAt: now
                ),
            ],
            relations: []
        )
        store.lastSavedCodex = store.codex

        store.updateCodexCard(id: "seed", patch: CodexCardPatch(color: .mint))
        #expect(store.codex.cards.first?.color == .mint)

        // Layer-only patch: cream/mint not in fabula → yellow.
        store.updateCodexCard(id: "seed", patch: CodexCardPatch(layer: .fabula))
        #expect(store.codex.cards.first?.layer == .fabula)
        #expect(store.codex.cards.first?.color == .yellow)

        store.updateCodexCard(id: "seed", patch: CodexCardPatch(color: .seafoam))
        #expect(store.codex.cards.first?.color == .seafoam)

        // Explicit color invalid for current layer → yellow.
        store.updateCodexCard(id: "seed", patch: CodexCardPatch(color: .coral))
        #expect(store.codex.cards.first?.color == .yellow)
    }

    @Test("closeCodexCard deletes color-only empty cards")
    func closeDeletesColorOnlyEmptyCards() {
        let store = EditorStore()
        store.documentId = "doc-codex-color-empty"
        store.applyMetadata(
            title: "Draft",
            author: nil,
            language: "en",
            documentType: "publication",
            typography: DocumentTypography.default.rawValue,
            pageLayout: .default,
            editorAddons: .default
        )

        let emptyId = store.createCodexCard()
        #expect(emptyId != nil)
        store.updateCodexCard(id: emptyId!, patch: CodexCardPatch(color: .peach))
        #expect(store.codex.cards.first?.color == .peach)
        #expect(store.codex.cards.first?.isEmptyOfContent == true)
        store.closeCodexCard()
        #expect(store.codex.cards.isEmpty)
    }

    @Test("createCodexCard defaults layer from browse mode")
    func createDefaultsLayerFromBrowseMode() {
        let store = EditorStore()
        store.documentId = "doc-codex-layer-default"
        store.applyMetadata(
            title: "Draft",
            author: nil,
            language: "en",
            documentType: "publication",
            typography: DocumentTypography.default.rawValue,
            pageLayout: .default,
            editorAddons: .default
        )

        let fabulaId = store.createCodexCard(defaultLayer: .fabula)
        #expect(fabulaId != nil)
        let fabula = store.codex.cards.first { $0.id == fabulaId }
        #expect(fabula?.layer == .fabula)
        #expect(fabula?.fabulaOrder == 0)

        let sjuzhetId = store.createCodexCard(defaultLayer: .sjuzhet)
        #expect(sjuzhetId != nil)
        let sjuzhet = store.codex.cards.first { $0.id == sjuzhetId }
        #expect(sjuzhet?.layer == .sjuzhet)
        #expect(sjuzhet?.fabulaOrder == nil)

        let secondFabulaId = store.createCodexCard(defaultLayer: .fabula)
        let secondFabula = store.codex.cards.first { $0.id == secondFabulaId }
        #expect(secondFabula?.layer == .fabula)
        #expect(secondFabula?.fabulaOrder == 1)
    }

    @Test("search filter returns matching cards only")
    func searchFilter() {
        let store = EditorStore()
        store.documentId = "doc-search"
        store.applyMetadata(
            title: "Draft",
            author: nil,
            language: "en",
            documentType: "publication",
            typography: DocumentTypography.default.rawValue,
            pageLayout: .default,
            editorAddons: .default
        )
        let now = Date()
        store.codex = CodexFile(
            cards: [
                CodexCard(id: "1", title: "Alpha", body: "one", order: 0, createdAt: now, updatedAt: now),
                CodexCard(id: "2", title: "Beta", body: "two", tags: ["Alpha"], order: 1, createdAt: now, updatedAt: now),
                CodexCard(id: "3", title: "Gamma", body: "three", order: 2, createdAt: now, updatedAt: now),
            ],
            relations: []
        )

        store.applyCodexSearchQueryNow("alpha")
        #expect(store.filteredCodexCards.map(\.id) == ["1", "2"])
    }

    @Test("Sjuzhet narration filter excludes fabula and keeps All sort")
    func sjuzhetNarrationFilter() {
        let store = EditorStore()
        store.documentId = "doc-sjuzhet"
        store.applyMetadata(
            title: "Draft",
            author: nil,
            language: "en",
            documentType: "publication",
            typography: DocumentTypography.default.rawValue,
            pageLayout: .default,
            editorAddons: .default
        )
        let now = Date()
        store.codex = CodexFile(
            cards: [
                CodexCard(
                    id: "f",
                    title: "Fabula",
                    body: "",
                    layer: .fabula,
                    order: 0,
                    createdAt: now,
                    updatedAt: now
                ),
                CodexCard(
                    id: "s2",
                    title: "Sjuzhet late",
                    body: "",
                    layer: .sjuzhet,
                    order: 2,
                    createdAt: now,
                    updatedAt: now
                ),
                CodexCard(
                    id: "u",
                    title: "Unset",
                    body: "",
                    order: 1,
                    createdAt: now,
                    updatedAt: now
                ),
                CodexCard(
                    id: "s1",
                    title: "Sjuzhet early",
                    body: "",
                    layer: .sjuzhet,
                    order: 0,
                    createdAt: now,
                    updatedAt: now
                ),
            ],
            relations: []
        )

        #expect(store.sortedSjuzhetNarrationCards.map(\.id) == ["s1", "s2", "u"])
        store.applyCodexSearchQueryNow("early")
        #expect(store.filteredSjuzhetNarrationCards.map(\.id) == ["s1"])
    }

    @Test("Fabula narration reorder assigns fabulaOrder")
    func fabulaNarrationReorder() {
        let store = EditorStore()
        store.documentId = "doc-fabula"
        store.applyMetadata(
            title: "Draft",
            author: nil,
            language: "en",
            documentType: "publication",
            typography: DocumentTypography.default.rawValue,
            pageLayout: .default,
            editorAddons: .default
        )
        let now = Date()
        store.codex = CodexFile(
            cards: [
                CodexCard(
                    id: "a",
                    title: "A",
                    body: "",
                    layer: .fabula,
                    fabulaOrder: 0,
                    order: 0,
                    createdAt: now,
                    updatedAt: now
                ),
                CodexCard(
                    id: "b",
                    title: "B",
                    body: "",
                    fabulaOrder: 1,
                    order: 1,
                    createdAt: now,
                    updatedAt: now
                ),
                CodexCard(
                    id: "s",
                    title: "S",
                    body: "",
                    layer: .sjuzhet,
                    fabulaOrder: 9,
                    order: 2,
                    createdAt: now,
                    updatedAt: now
                ),
            ],
            relations: []
        )

        store.reorderFabulaNarration(orderedMemberIds: ["a"])
        #expect(store.codex.cards.first { $0.id == "a" }?.fabulaOrder == 0)
        #expect(store.codex.cards.first { $0.id == "b" }?.fabulaOrder == 1)
        #expect(store.codex.cards.first { $0.id == "s" }?.fabulaOrder == 9)
    }

    @Test("Fabula narration move remaps fabulaOrder")
    func fabulaNarrationListMove() {
        let store = EditorStore()
        store.documentId = "doc-fabula-move"
        store.applyMetadata(
            title: "Draft",
            author: nil,
            language: "en",
            documentType: "publication",
            typography: DocumentTypography.default.rawValue,
            pageLayout: .default,
            editorAddons: .default
        )
        let now = Date()
        store.codex = CodexFile(
            cards: [
                CodexCard(
                    id: "a",
                    title: "A",
                    body: "",
                    layer: .fabula,
                    fabulaOrder: 0,
                    order: 0,
                    createdAt: now,
                    updatedAt: now
                ),
                CodexCard(
                    id: "b",
                    title: "B",
                    body: "",
                    layer: .fabula,
                    fabulaOrder: 1,
                    order: 1,
                    createdAt: now,
                    updatedAt: now
                ),
                CodexCard(
                    id: "c",
                    title: "C",
                    body: "",
                    layer: .fabula,
                    fabulaOrder: 2,
                    order: 2,
                    createdAt: now,
                    updatedAt: now
                ),
            ],
            relations: []
        )

        let moved = CodexFabulaNarration.movingIds(["a", "b", "c"], fromOffsets: IndexSet(integer: 0), toOffset: 3)
        #expect(moved == ["b", "c", "a"])
        store.reorderFabulaNarration(orderedMemberIds: moved)
        #expect(store.codex.cards.first { $0.id == "b" }?.fabulaOrder == 0)
        #expect(store.codex.cards.first { $0.id == "c" }?.fabulaOrder == 1)
        #expect(store.codex.cards.first { $0.id == "a" }?.fabulaOrder == 2)
        #expect(store.hasUnsavedCodexChanges)
    }

    @Test("read-only blocks Fabula narration reorder")
    func fabulaNarrationReorderReadOnly() {
        let store = EditorStore()
        store.documentId = "doc-fabula-ro"
        store.applyMetadata(
            title: "Draft",
            author: nil,
            language: "en",
            documentType: "publication",
            typography: DocumentTypography.default.rawValue,
            pageLayout: .default,
            editorAddons: .default
        )
        let now = Date()
        store.codex = CodexFile(
            cards: [
                CodexCard(
                    id: "a",
                    title: "A",
                    body: "",
                    layer: .fabula,
                    fabulaOrder: 0,
                    order: 0,
                    createdAt: now,
                    updatedAt: now
                ),
                CodexCard(
                    id: "b",
                    title: "B",
                    body: "",
                    layer: .fabula,
                    fabulaOrder: 1,
                    order: 1,
                    createdAt: now,
                    updatedAt: now
                ),
            ],
            relations: []
        )
        store.lastSavedCodex = store.codex
        store.lockedByOther = DocumentLockHeld(
            message: "Locked",
            lockedBy: "other-user",
            lockedAt: "2026-01-01T00:00:00.000Z",
            lockExpiresAt: "2099-01-01T00:00:00.000Z"
        )
        #expect(store.isReadOnly)
        store.reorderFabulaNarration(orderedMemberIds: ["b", "a"])
        #expect(store.codex.cards.first { $0.id == "a" }?.fabulaOrder == 0)
        #expect(store.codex.cards.first { $0.id == "b" }?.fabulaOrder == 1)
        #expect(!store.hasUnsavedCodexChanges)
    }

    @Test("read-only and non-publication block writes")
    func writeGuards() {
        let store = EditorStore()
        store.documentId = "doc-ro"
        store.applyMetadata(
            title: "Draft",
            author: nil,
            language: "en",
            documentType: "plain",
            typography: DocumentTypography.default.rawValue,
            pageLayout: .default,
            editorAddons: .default
        )
        #expect(!store.canHaveCodex)
        #expect(store.createCodexCard() == nil)

        store.applyMetadata(
            title: "Draft",
            author: nil,
            language: "en",
            documentType: "publication",
            typography: DocumentTypography.default.rawValue,
            pageLayout: .default,
            editorAddons: .default
        )
        store.lockedByOther = DocumentLockHeld(
            message: "Locked",
            lockedBy: "other-user",
            lockedAt: "2026-01-01T00:00:00.000Z",
            lockExpiresAt: "2099-01-01T00:00:00.000Z"
        )
        #expect(store.isReadOnly)
        #expect(store.createCodexCard() == nil)
    }
}
