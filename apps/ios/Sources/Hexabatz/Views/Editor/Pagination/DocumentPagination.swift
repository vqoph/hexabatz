import CoreGraphics
import Foundation
import HexabatzCore

struct PaginationBox: Equatable, Sendable {
    var pos: Int
    var heightPx: CGFloat
    var spacingBeforePx: CGFloat
    var splittable: Bool
    var keepWithNext: Bool
    var occupyFullPage: Bool

    init(
        pos: Int,
        heightPx: CGFloat,
        spacingBeforePx: CGFloat,
        splittable: Bool,
        keepWithNext: Bool,
        occupyFullPage: Bool = false
    ) {
        self.pos = pos
        self.heightPx = heightPx
        self.spacingBeforePx = spacingBeforePx
        self.splittable = splittable
        self.keepWithNext = keepWithNext
        self.occupyFullPage = occupyFullPage
    }
}

struct PaginationLine: Equatable, Sendable {
    var pos: Int
    var topPx: CGFloat
    var bottomPx: CGFloat
}

struct PaginationBreak: Equatable, Sendable, Codable {
    var pos: Int
    var trailingSpacePx: CGFloat
}

struct PaginationResult: Equatable, Sendable {
    var breaks: [PaginationBreak]
    var pageCount: Int
}

/// Page-flow pagination via hexabatz-core UniFFI (no Swift algo mirror).
enum DocumentPagination {
    private static let defaultMinLines = 2

    static func paginateDocument(
        boxes: [PaginationBox],
        contentHeightPx: CGFloat,
        linesFor: ((Int) -> [PaginationLine])? = nil,
        minLinesBefore: Int = defaultMinLines,
        minLinesAfter: Int = defaultMinLines
    ) -> PaginationResult {
        let lines: [[[String: Any]]]?
        if let callback = linesFor {
            lines = boxes.indices.map { index in
                callback(index).map { line -> [String: Any] in
                    [
                        "pos": line.pos,
                        "topPx": Double(line.topPx),
                        "bottomPx": Double(line.bottomPx),
                    ]
                }
            }
        } else {
            lines = nil
        }

        var payload: [String: Any] = [
            "boxes": boxes.map { box in
                [
                    "pos": box.pos,
                    "heightPx": Double(box.heightPx),
                    "spacingBeforePx": Double(box.spacingBeforePx),
                    "splittable": box.splittable,
                    "keepWithNext": box.keepWithNext,
                    "occupyFullPage": box.occupyFullPage,
                ] as [String: Any]
            },
            "contentHeightPx": Double(contentHeightPx),
            "minLinesBefore": minLinesBefore,
            "minLinesAfter": minLinesAfter,
        ]
        if let lines {
            payload["lines"] = lines
        }

        guard let data = try? JSONSerialization.data(withJSONObject: payload),
              let inputJson = String(data: data, encoding: .utf8)
        else {
            return PaginationResult(breaks: [], pageCount: 1)
        }

        let raw = ffiPaginateJson(inputJson: inputJson)
        guard let outData = raw.data(using: .utf8),
              let obj = try? JSONSerialization.jsonObject(with: outData) as? [String: Any],
              let pageCount = obj["pageCount"] as? Int
        else {
            return PaginationResult(breaks: [], pageCount: 1)
        }

        let breaksRaw = obj["breaks"] as? [[String: Any]] ?? []
        let breaks: [PaginationBreak] = breaksRaw.compactMap { item in
            guard let pos = item["pos"] as? Int else { return nil }
            let trailing = (item["trailingSpacePx"] as? Double).map { CGFloat($0) } ?? 0
            return PaginationBreak(pos: pos, trailingSpacePx: trailing)
        }
        return PaginationResult(breaks: breaks, pageCount: pageCount)
    }
}
