import Foundation
import HexabatzCore

/// Ordered absolute UTF-16 ranges covering a document — built via hexabatz-core.
struct DocumentSegmentIndex: Equatable, Sendable {
    let ranges: [NSRange]

    var count: Int { ranges.count }

    subscript(index: Int) -> NSRange {
        ranges[index]
    }

    func index(containingAbsoluteOffset offset: Int) -> Int? {
        guard !ranges.isEmpty else { return nil }
        let clamped = max(0, offset)
        for (index, range) in ranges.enumerated() {
            let end = range.location + range.length
            if index == ranges.count - 1 {
                if clamped >= range.location { return index }
            } else if clamped >= range.location && clamped < end {
                return index
            }
        }
        return ranges.indices.last
    }

    static func build(from markdown: String) -> DocumentSegmentIndex {
        let raw = ffiSegmentRangesJson(markdown: markdown)
        guard let data = raw.data(using: .utf8),
              let decoded = try? JSONSerialization.jsonObject(with: data) as? [[String: Any]]
        else {
            return DocumentSegmentIndex(ranges: [NSRange(location: 0, length: 0)])
        }
        let ranges: [NSRange] = decoded.compactMap { item in
            guard let location = item["location"] as? Int,
                  let length = item["length"] as? Int
            else { return nil }
            return NSRange(location: location, length: length)
        }
        return DocumentSegmentIndex(ranges: ranges.isEmpty
            ? [NSRange(location: 0, length: 0)]
            : ranges)
    }
}
