import Foundation
import HexabatzCore

// UniFFI bridge for packages/core. XCFramework required.
// Destination folio measure/paginate: `DestinationCorePagination` (metrics JSON +
// `ffiMeasureMarkdownPageBoxesJson` + `ffiPaginateJson`) — not TextKit / not live API.
// Codex calls live in `HexabatzCoreBridge+Codex.swift`.

enum HexabatzCoreBridge {
    static let isLinked = true

    static func shouldUseEditWindow(contentUTF16Count: Int) -> Bool {
        return ffiShouldUseEditWindow(contentUtf16Count: UInt32(max(0, contentUTF16Count)))
    }

    static func canShiftWindow(
        isFirstResponder: Bool,
        nanosecondsSinceLastEdit: UInt64?
    ) -> Bool {
        let ms: UInt64? = nanosecondsSinceLastEdit.map { $0 / 1_000_000 }
        return ffiCanShiftEditWindow(isFocused: isFirstResponder, millisecondsSinceLastEdit: ms)
    }

    static func segmentCount(markdown: String) -> Int {
        return Int(ffiSegmentCount(markdown: markdown))
    }

    static func utf16Length(_ text: String) -> Int {
        return Int(ffiUtf16Len(text: text))
    }

    /// Wire `"plain" | "publication" | "poem"`; `nil` when unknown.
    static func parseDocumentType(_ wire: String) -> String? {
        return ffiParseDocumentType(wire: wire)
    }

    static func canDocumentHaveChapters(documentType: String) -> Bool {
        return ffiCanDocumentHaveChapters(documentType: documentType)
    }

    static func canDocumentHaveNotes(documentType: String) -> Bool {
        return ffiCanDocumentHaveNotes(documentType: documentType)
    }

    static func canDocumentHaveCodex(documentType: String) -> Bool {
        return ffiCanDocumentHaveCodex(documentType: documentType)
    }

    static func canDocumentHaveHeadings(documentType: String) -> Bool {
        return ffiCanDocumentHaveHeadings(documentType: documentType)
    }

    static func canDocumentHaveLinks(documentType: String) -> Bool {
        return ffiCanDocumentHaveLinks(documentType: documentType)
    }

    static func canDocumentHaveBlockquotes(documentType: String) -> Bool {
        return ffiCanDocumentHaveBlockquotes(documentType: documentType)
    }

    static func canDocumentHavePagesView(documentType: String) -> Bool {
        return ffiCanDocumentHavePagesView(documentType: documentType)
    }

    static func findVisibleText(
        markdown: String,
        query: String,
        caseSensitive: Bool
    ) -> [DocumentFindMatch] {
        let json = ffiFindVisibleTextJson(
            markdown: markdown,
            query: query,
            caseSensitive: caseSensitive
        )
        return DocumentFindModels.decodeMatches(from: json)
    }

    /// Find in a UTF-16 subrange; match locations are absolute in `markdown`.
    static func findVisibleTextInRange(
        markdown: String,
        query: String,
        caseSensitive: Bool,
        range: NSRange
    ) -> [DocumentFindMatch] {
        let json = ffiFindVisibleTextInRangeJson(
            markdown: markdown,
            query: query,
            caseSensitive: caseSensitive,
            rangeLocation: UInt32(max(0, range.location)),
            rangeLength: UInt32(max(0, range.length))
        )
        return DocumentFindModels.decodeMatches(from: json)
    }

    static func replaceVisibleMatch(
        markdown: String,
        matchIndex: Int,
        query: String,
        replacement: String,
        caseSensitive: Bool
    ) -> String {
        ffiReplaceVisibleMatch(
            markdown: markdown,
            matchIndex: UInt32(max(0, matchIndex)),
            query: query,
            replacement: replacement,
            caseSensitive: caseSensitive
        )
    }

    static func replaceAllVisibleMatches(
        markdown: String,
        query: String,
        replacement: String,
        caseSensitive: Bool
    ) -> String {
        ffiReplaceAllVisibleMatches(
            markdown: markdown,
            query: query,
            replacement: replacement,
            caseSensitive: caseSensitive
        )
    }

    // MARK: - Page layout (core only — no Swift algorithms / no soft fallbacks)

    /// Sanitize / clamp raw page-layout JSON via core (`null` → pocket).
    static func resolveDocumentPageLayoutJson(_ rawJson: String) -> DocumentPageLayout {
        decodeRequired(
            DocumentPageLayout.self,
            from: ffiResolveDocumentPageLayoutJson(rawJson: rawJson),
            context: "resolveDocumentPageLayoutJson"
        )
    }

    static func resolveDocumentPageLayout(_ layout: DocumentPageLayout?) -> DocumentPageLayout {
        resolveDocumentPageLayoutJson(encodeRequired(layout, context: "encode page layout"))
    }

    static func resolvePageGeometry(_ layout: DocumentPageLayout) -> ResolvedPageGeometry {
        let layoutJson = encodeRequired(layout, context: "encode page layout")
        return decodeRequired(
            ResolvedPageGeometry.self,
            from: ffiResolvePageGeometryJson(layoutJson: layoutJson),
            context: "resolvePageGeometryJson"
        )
    }

    static func resolvePageTypography(_ layout: DocumentPageLayout) -> ResolvedPageTypography {
        let layoutJson = encodeRequired(layout, context: "encode page layout")
        return decodeRequired(
            ResolvedPageTypography.self,
            from: ffiResolvePageTypographyJson(layoutJson: layoutJson),
            context: "resolvePageTypographyJson"
        )
    }

    static func resolvePagePreviewScale(
        _ layout: DocumentPageLayout,
        availableWidthPx: Double? = nil
    ) -> Double {
        let layoutJson = encodeRequired(layout, context: "encode page layout")
        return ffiResolvePagePreviewScale(
            layoutJson: layoutJson,
            availableWidthPx: availableWidthPx
        )
    }

    static func resolvePagePreviewGeometry(
        _ layout: DocumentPageLayout,
        availableWidthPx: Double? = nil
    ) -> ResolvedPagePreviewGeometry {
        let layoutJson = encodeRequired(layout, context: "encode page layout")
        return decodeRequired(
            ResolvedPagePreviewGeometry.self,
            from: ffiResolvePagePreviewGeometryJson(
                layoutJson: layoutJson,
                availableWidthPx: availableWidthPx
            ),
            context: "resolvePagePreviewGeometryJson"
        )
    }

    /// Canonical typography id (`literata` when unknown).
    static func resolveDocumentTypographyId(_ raw: String?) -> String {
        ffiResolveDocumentTypographyId(raw: raw)
    }

    // MARK: - Document diff (history viewer)

    /// Unchanged lines kept around each change hunk (`DEFAULT_DIFF_CONTEXT`).
    static func defaultDiffContext() -> Int {
        Int(ffiDefaultDiffContext())
    }

    /// Line diff (LCS) of `before` → `after` for the history panel.
    static func diffLines(before: String, after: String) -> [DocumentDiffLine] {
        DocumentDiffModels.decodeLines(from: ffiDiffLinesJson(before: before, after: after))
    }

    /// Summarize a line diff into addition / deletion counts.
    static func summarizeDiff(_ lines: [DocumentDiffLine]) -> DocumentDiffSummary {
        guard let json = DocumentDiffModels.encodeLines(lines) else {
            return DocumentDiffSummary(additions: 0, deletions: 0)
        }
        return DocumentDiffModels.decodeSummary(from: ffiSummarizeDiffJson(linesJson: json))
    }

    /// Collapse long equal runs for the viewer. `context` defaults to `defaultDiffContext()`.
    static func collapseUnchangedLines(
        _ lines: [DocumentDiffLine],
        context: Int? = nil
    ) -> [DocumentDiffDisplayLine] {
        guard let json = DocumentDiffModels.encodeLines(lines) else { return [] }
        let ctx = context.map { UInt32(max(0, $0)) }
        return DocumentDiffModels.decodeDisplayLines(
            from: ffiCollapseUnchangedLinesJson(linesJson: json, context: ctx)
        )
    }

    static func encodeRequired<T: Encodable>(_ value: T, context: String) -> String {
        guard let data = try? JSONCoding.makeEncoder().encode(value),
              let string = String(data: data, encoding: .utf8)
        else {
            preconditionFailure("hexabatz-core bridge failed to \(context)")
        }
        return string
    }

    static func encodeRequired(_ layout: DocumentPageLayout?, context: String) -> String {
        guard let layout else { return "null" }
        return encodeRequired(layout, context: context)
    }

    static func decodeRequired<T: Decodable>(
        _ type: T.Type,
        from raw: String,
        context: String
    ) -> T {
        guard let data = raw.data(using: .utf8),
              let value = try? JSONCoding.makeDecoder().decode(type, from: data)
        else {
            preconditionFailure("hexabatz-core \(context) returned undecodable JSON: \(raw)")
        }
        return value
    }
}
