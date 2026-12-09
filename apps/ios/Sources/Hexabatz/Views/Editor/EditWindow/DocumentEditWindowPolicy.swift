import Foundation

/// Edit-window policy constants (aligned with hexabatz-core).
/// Threshold checks go through `HexabatzCoreBridge` / UniFFI.
enum DocumentEditWindowPolicy {
    static let activationThresholdUTF16 = 80_000
    static let fallbackChunkUTF16 = 60_000
    static let softWindowCapUTF16 = 180_000
    static let typingQuietPeriodNanoseconds: UInt64 = 400_000_000
    static let edgeTriggerPoints = 72
    static let minimumLoaderDisplayNanoseconds: UInt64 = 280_000_000

    static func shouldUseWindow(contentUTF16Count: Int) -> Bool {
        HexabatzCoreBridge.shouldUseEditWindow(contentUTF16Count: contentUTF16Count)
    }

    static func canShiftWindow(
        isFirstResponder: Bool,
        nanosecondsSinceLastEdit: UInt64?
    ) -> Bool {
        HexabatzCoreBridge.canShiftWindow(
            isFirstResponder: isFirstResponder,
            nanosecondsSinceLastEdit: nanosecondsSinceLastEdit
        )
    }
}
