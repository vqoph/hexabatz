import Foundation

/// Absolute ↔ mounted-local UTF-16 mapping for the live edit window (or full document).
struct EditWindowCoordinateSpace: Equatable, Sendable {
    let mountedAbsoluteStart: Int
    let mountedAbsoluteLength: Int

    var mountedAbsoluteRange: NSRange {
        NSRange(location: mountedAbsoluteStart, length: mountedAbsoluteLength)
    }

    var mountedEnd: Int {
        mountedAbsoluteStart + mountedAbsoluteLength
    }

    static func fullDocument(utf16Length: Int) -> EditWindowCoordinateSpace {
        EditWindowCoordinateSpace(
            mountedAbsoluteStart: 0,
            mountedAbsoluteLength: max(0, utf16Length)
        )
    }

    static func from(window: DocumentEditWindow) -> EditWindowCoordinateSpace {
        let range = window.mountedAbsoluteRange
        return EditWindowCoordinateSpace(
            mountedAbsoluteStart: range.location,
            mountedAbsoluteLength: range.length
        )
    }

    /// Maps an absolute UTF-16 offset into the mounted buffer, or `nil` when outside.
    func localOffset(fromAbsolute absolute: Int) -> Int? {
        guard absolute >= mountedAbsoluteStart, absolute <= mountedEnd else { return nil }
        return absolute - mountedAbsoluteStart
    }

    func absoluteOffset(fromLocal local: Int) -> Int {
        mountedAbsoluteStart + max(0, local)
    }

    func localRange(forAbsolute absolute: NSRange) -> NSRange? {
        DocumentFindRevealMapping.localRange(
            forAbsolute: absolute,
            localOffsetFromAbsolute: localOffset(fromAbsolute:)
        )
    }
}
