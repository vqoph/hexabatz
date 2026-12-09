import CoreGraphics
import Foundation
import HexabatzCore

/// Local-first destination measure + paginate via hexabatz-core UniFFI and
/// bundled `shared-assets` metrics JSON (same path as web/API).
enum DestinationCorePagination {
    /// Measure markdown with injected metrics, then paginate. Requires
    /// the HexabatzCore XCFramework and a metrics resource for `typography`.
    static func paginate(
        markdown: String,
        pageLayout: DocumentPageLayout,
        typography: DocumentTypography
    ) -> PaginationResult? {
        guard let metricsJson = FontAdvanceMetricsLoader.jsonString(for: typography) else {
            return nil
        }
        let layoutJson = pageLayout.jsonStorageValue
        let measureRaw = ffiMeasureMarkdownPageBoxesJson(
            markdown: markdown,
            layoutJson: layoutJson,
            metricsJson: metricsJson
        )
        guard let measured = parseMeasure(measureRaw) else {
            return PaginationResult(breaks: [], pageCount: 1)
        }
        return DocumentPagination.paginateDocument(
            boxes: measured.boxes,
            contentHeightPx: measured.contentHeightPx,
            linesFor: { index in
                measured.lines.indices.contains(index) ? measured.lines[index] : []
            }
        )
    }

    private struct MeasureResult {
        var boxes: [PaginationBox]
        var lines: [[PaginationLine]]
        var contentHeightPx: CGFloat
    }

    private static func parseMeasure(_ raw: String) -> MeasureResult? {
        guard let data = raw.data(using: .utf8),
              let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any]
        else {
            return nil
        }

        let contentHeight = cgFloat(obj["contentHeightPx"]) ?? 0
        let boxesRaw = obj["boxes"] as? [[String: Any]] ?? []
        let linesRaw = obj["lines"] as? [[[String: Any]]] ?? []

        let boxes: [PaginationBox] = boxesRaw.compactMap { item in
            guard let pos = intValue(item["pos"]) else { return nil }
            return PaginationBox(
                pos: pos,
                heightPx: cgFloat(item["heightPx"]) ?? 0,
                spacingBeforePx: cgFloat(item["spacingBeforePx"]) ?? 0,
                splittable: item["splittable"] as? Bool ?? false,
                keepWithNext: item["keepWithNext"] as? Bool ?? false,
                occupyFullPage: item["occupyFullPage"] as? Bool ?? false
            )
        }

        let lines: [[PaginationLine]] = linesRaw.map { boxLines in
            boxLines.compactMap { line in
                guard let pos = intValue(line["pos"]) else { return nil }
                return PaginationLine(
                    pos: pos,
                    topPx: cgFloat(line["topPx"]) ?? 0,
                    bottomPx: cgFloat(line["bottomPx"]) ?? 0
                )
            }
        }

        return MeasureResult(boxes: boxes, lines: lines, contentHeightPx: contentHeight)
    }

    private static func intValue(_ value: Any?) -> Int? {
        switch value {
        case let n as Int: return n
        case let n as NSNumber: return n.intValue
        default: return nil
        }
    }

    private static func cgFloat(_ value: Any?) -> CGFloat? {
        switch value {
        case let n as Double: return CGFloat(n)
        case let n as Int: return CGFloat(n)
        case let n as NSNumber: return CGFloat(truncating: n)
        default: return nil
        }
    }
}
