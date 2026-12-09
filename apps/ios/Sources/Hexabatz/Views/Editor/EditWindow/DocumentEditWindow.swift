import Foundation
import HexabatzCore

// UniFFI-backed sliding edit window (hexabatz-core).
// Requires Vendor/HexabatzCore.xcframework.

/// Sliding 3-slot edit window (`prev | current | next`) over a full markdown document.
struct DocumentEditWindow: Equatable, Sendable {
    private let handle: FfiDocumentEditWindow

    private init(handle: FfiDocumentEditWindow) {
        self.handle = handle
    }

    /// Full document body (source of truth for store / PUT).
    var fullContent: String {
        handle.fullContent()
    }

    var segments: DocumentSegmentIndex {
        DocumentSegmentIndex.build(from: fullContent)
    }

    var centerIndex: Int {
        Int(handle.centerIndex())
    }

    var mountedMarkdown: String {
        handle.mountedMarkdown()
    }

    var mountedAbsoluteRange: NSRange {
        let range = handle.mountedAbsoluteRange()
        return NSRange(location: Int(range.location), length: Int(range.length))
    }

    var mountedSegmentRange: ClosedRange<Int> {
        let range = handle.mountedSegmentRange()
        return Int(range.lower)...Int(range.upper)
    }

    var segmentCount: Int {
        Int(handle.segmentCount())
    }

    var canShiftBackward: Bool {
        handle.canShiftBackward()
    }

    var canShiftForward: Bool {
        handle.canShiftForward()
    }

    static func make(
        fullContent: String,
        preferredAbsoluteOffset: Int = 0
    ) -> DocumentEditWindow? {
        guard let handle = ffiDocumentEditWindowMake(
            fullContent: fullContent,
            preferredAbsoluteOffset: UInt32(max(0, preferredAbsoluteOffset))
        ) else {
            return nil
        }
        return DocumentEditWindow(handle: handle)
    }

    func absoluteOffset(fromLocal local: Int) -> Int {
        Int(handle.absoluteOffset(fromLocal: UInt32(max(0, local))))
    }

    func localOffset(fromAbsolute absolute: Int) -> Int? {
        handle.localOffset(fromAbsolute: UInt32(max(0, absolute))).map(Int.init)
    }

    func localLine(fromGlobalLine globalLine: Int) -> Int? {
        handle.localLine(globalLine: UInt32(max(0, globalLine))).map(Int.init)
    }

    mutating func splice(localMarkdown: String) {
        handle.splice(localMarkdown: localMarkdown)
    }

    mutating func replaceFullContent(_ nextFull: String, preferredAbsoluteOffset: Int) {
        handle.replaceFullContent(
            nextFull: nextFull,
            preferredAbsoluteOffset: UInt32(max(0, preferredAbsoluteOffset))
        )
    }

    @discardableResult
    mutating func shift(by delta: Int) -> Bool {
        handle.shift(delta: Int32(delta))
    }

    mutating func focusAbsoluteOffset(_ absoluteOffset: Int) {
        handle.focusAbsoluteOffset(absoluteOffset: UInt32(max(0, absoluteOffset)))
    }

    mutating func focusGlobalLine(_ globalLine: Int) {
        handle.focusGlobalLine(globalLine: UInt32(max(0, globalLine)))
    }

    static func == (lhs: DocumentEditWindow, rhs: DocumentEditWindow) -> Bool {
        lhs.fullContent == rhs.fullContent
            && lhs.centerIndex == rhs.centerIndex
            && lhs.mountedMarkdown == rhs.mountedMarkdown
            && lhs.mountedAbsoluteRange == rhs.mountedAbsoluteRange
            && lhs.mountedSegmentRange == rhs.mountedSegmentRange
    }

    static func utf16Offset(ofGlobalLine globalLine: Int, in markdown: String) -> Int {
        if globalLine <= 1 { return 0 }
        let ns = markdown as NSString
        var location = 0
        var currentLine = 1
        while currentLine < globalLine && location < ns.length {
            let rest = ns.substring(from: location) as NSString
            let range = rest.range(of: "\n")
            if range.location == NSNotFound { return ns.length }
            location += range.location + 1
            currentLine += 1
        }
        return min(location, ns.length)
    }

    static func lineNumber(atUTF16Offset offset: Int, in markdown: String) -> Int {
        let ns = markdown as NSString
        let probe = min(max(0, offset), ns.length)
        var newlineCount = 0
        for index in 0..<probe where ns.character(at: index) == 10 {
            newlineCount += 1
        }
        return newlineCount + 1
    }
}
