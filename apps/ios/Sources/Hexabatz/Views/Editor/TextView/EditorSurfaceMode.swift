import Foundation

/// Docs-like editor surface mode: reading vs writing.
/// Orthogonal to `EditorMode` (visual / source rendering).
enum EditorSurfaceMode: Equatable, Sendable {
    /// Keyboard dismissed — nav may hide on scroll; format toolbar absent.
    case view
    /// First-responder editing — nav + format locked visible.
    case edit
}
