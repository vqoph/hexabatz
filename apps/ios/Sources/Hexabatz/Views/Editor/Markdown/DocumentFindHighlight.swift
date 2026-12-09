import UIKit

@MainActor
enum DocumentFindHighlight {
    nonisolated static let matchKey = NSAttributedString.Key("hexabatz.findMatch")
    nonisolated static let activeMatchKey = NSAttributedString.Key("hexabatz.findMatchActive")

    static func apply(
        ranges: [(range: NSRange, isActive: Bool)],
        to textView: UITextView
    ) {
        clear(in: textView)
        let storage = textView.textStorage
        storage.beginEditing()
        paint(ranges, onto: storage)
        storage.endEditing()
    }

    /// Paint find marks without clearing first (used after visual syntax reformat).
    nonisolated static func paint(
        _ ranges: [(range: NSRange, isActive: Bool)],
        onto storage: NSMutableAttributedString
    ) {
        for entry in ranges {
            let range = entry.range
            guard range.length > 0, NSMaxRange(range) <= storage.length else { continue }
            let key = entry.isActive ? activeMatchKey : matchKey
            let color = entry.isActive
                ? UIColor.systemOrange.withAlphaComponent(0.45)
                : UIColor.systemYellow.withAlphaComponent(0.4)
            storage.addAttribute(key, value: true, range: range)
            storage.addAttribute(.backgroundColor, value: color, range: range)
        }
    }

    /// Snapshot find marks that intersect `range` before a `setAttributes` wipe.
    nonisolated static func preservedRanges(
        in storage: NSAttributedString,
        intersecting range: NSRange
    ) -> [(range: NSRange, isActive: Bool)] {
        guard range.length > 0, storage.length > 0 else { return [] }
        var result: [(range: NSRange, isActive: Bool)] = []
        for (key, isActive) in [(matchKey, false), (activeMatchKey, true)] {
            storage.enumerateAttribute(key, in: range) { value, attrRange, _ in
                guard value != nil else { return }
                let overlap = NSIntersectionRange(attrRange, range)
                guard overlap.length > 0 else { return }
                result.append((range: overlap, isActive: isActive))
            }
        }
        return result
    }

    static func clear(in textView: UITextView) {
        let storage = textView.textStorage
        let fullRange = NSRange(location: 0, length: storage.length)
        guard fullRange.length > 0 else { return }
        storage.beginEditing()
        for key in [matchKey, activeMatchKey] {
            storage.enumerateAttribute(key, in: fullRange) { _, range, _ in
                storage.removeAttribute(matchKey, range: range)
                storage.removeAttribute(activeMatchKey, range: range)
                storage.removeAttribute(.backgroundColor, range: range)
            }
        }
        storage.endEditing()
    }
}
