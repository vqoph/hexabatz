import Foundation

/// Cached Codex browse id lists — recomputed when `codex` changes, never on view read.
/// Decoded as-is from `ffiCodexViewsJson`. A narration view is its layer block then the unset block.
struct CodexViews: Codable, Equatable, Sendable {
    static let empty = CodexViews(
        allIds: [],
        fabulaLayerIds: [],
        fabulaUnsetIds: [],
        sjuzhetLayerIds: [],
        sjuzhetUnsetIds: []
    )

    /// Document order (all cards).
    var allIds: [String]
    /// Fabula-layer block (narration order); also the reorder handles.
    var fabulaLayerIds: [String]
    var fabulaUnsetIds: [String]
    /// Sjuzhet-layer block (document order).
    var sjuzhetLayerIds: [String]
    var sjuzhetUnsetIds: [String]

    var fabulaIds: [String] { fabulaLayerIds + fabulaUnsetIds }
    var sjuzhetIds: [String] { sjuzhetLayerIds + sjuzhetUnsetIds }

    private enum CodingKeys: String, CodingKey {
        case allIds = "all"
        case fabulaLayerIds = "fabulaLayer"
        case fabulaUnsetIds = "fabulaUnset"
        case sjuzhetLayerIds = "sjuzhetLayer"
        case sjuzhetUnsetIds = "sjuzhetUnset"
    }
}
