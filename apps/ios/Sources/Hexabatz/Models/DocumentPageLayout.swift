import Foundation

/// Destination page format presets (API + mobile).
/// Raw values must match `DOCUMENT_PAGE_FORMAT_PRESETS` in core / ts-shared.
enum DocumentPageFormatPreset: String, Codable, CaseIterable, Identifiable, Sendable {
    case pocket = "pocket"
    case a4 = "a4"
    case custom = "custom"

    static let `default`: DocumentPageFormatPreset = .pocket

    var id: String { rawValue }

    var displayName: String {
        switch self {
        case .pocket: return "Pocket book"
        case .a4: return "A4"
        case .custom: return "Custom"
        }
    }
}

/// Wire model for NestJS `DocumentPageLayoutDto` / core `DocumentPageLayout`.
/// All sanitize / geometry / typography / preview-px logic is in hexabatz-core.
struct DocumentPageLayout: Codable, Equatable, Sendable {
    var preset: DocumentPageFormatPreset
    var widthMm: Int?
    var heightMm: Int?
    var marginTopMm: Int?
    var marginBottomMm: Int?
    var marginLeftMm: Int?
    var marginRightMm: Int?
    var bodySizePt: Double?

    static let `default` = DocumentPageLayout(preset: .pocket)

    init(
        preset: DocumentPageFormatPreset,
        widthMm: Int? = nil,
        heightMm: Int? = nil,
        marginTopMm: Int? = nil,
        marginBottomMm: Int? = nil,
        marginLeftMm: Int? = nil,
        marginRightMm: Int? = nil,
        bodySizePt: Double? = nil
    ) {
        self.preset = preset
        self.widthMm = widthMm
        self.heightMm = heightMm
        self.marginTopMm = marginTopMm
        self.marginBottomMm = marginBottomMm
        self.marginLeftMm = marginLeftMm
        self.marginRightMm = marginRightMm
        self.bodySizePt = bodySizePt
    }

    init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        let presetRaw = try container.decodeIfPresent(String.self, forKey: .preset)
        preset = DocumentPageFormatPreset(rawValue: presetRaw ?? "") ?? .default
        widthMm = try container.decodeFlexibleIntIfPresent(forKey: .widthMm)
        heightMm = try container.decodeFlexibleIntIfPresent(forKey: .heightMm)
        marginTopMm = try container.decodeFlexibleIntIfPresent(forKey: .marginTopMm)
        marginBottomMm = try container.decodeFlexibleIntIfPresent(forKey: .marginBottomMm)
        marginLeftMm = try container.decodeFlexibleIntIfPresent(forKey: .marginLeftMm)
        marginRightMm = try container.decodeFlexibleIntIfPresent(forKey: .marginRightMm)
        bodySizePt = try container.decodeFlexibleDoubleIfPresent(forKey: .bodySizePt)
    }

    func encode(to encoder: Encoder) throws {
        var container = encoder.container(keyedBy: CodingKeys.self)
        try container.encode(preset.rawValue, forKey: .preset)
        if preset == .custom {
            try container.encodeIfPresent(widthMm, forKey: .widthMm)
            try container.encodeIfPresent(heightMm, forKey: .heightMm)
            try container.encodeIfPresent(marginTopMm, forKey: .marginTopMm)
            try container.encodeIfPresent(marginBottomMm, forKey: .marginBottomMm)
            try container.encodeIfPresent(marginLeftMm, forKey: .marginLeftMm)
            try container.encodeIfPresent(marginRightMm, forKey: .marginRightMm)
        }
        try container.encodeIfPresent(bodySizePt, forKey: .bodySizePt)
    }

    static func resolve(_ layout: DocumentPageLayout?) -> DocumentPageLayout {
        HexabatzCoreBridge.resolveDocumentPageLayout(layout)
    }

    static func resolve(json: String?) -> DocumentPageLayout {
        HexabatzCoreBridge.resolveDocumentPageLayoutJson(json ?? "null")
    }

    func sanitizedForAPI() -> DocumentPageLayout {
        Self.resolve(self)
    }

    func jsonString() throws -> String {
        let data = try JSONCoding.makeEncoder().encode(sanitizedForAPI())
        guard let string = String(data: data, encoding: .utf8) else {
            throw LocalStoreError.sqlite("Unable to encode page layout JSON")
        }
        return string
    }

    var jsonStorageValue: String {
        // Core always returns encodable JSON; failure means a programmer error.
        try! jsonString()
    }

    func resolvedGeometry() -> ResolvedPageGeometry {
        HexabatzCoreBridge.resolvePageGeometry(self)
    }

    func resolvedTypography() -> ResolvedPageTypography {
        HexabatzCoreBridge.resolvePageTypography(self)
    }

    func previewGeometry(availableWidthPx: Double? = nil) -> ResolvedPagePreviewGeometry {
        HexabatzCoreBridge.resolvePagePreviewGeometry(self, availableWidthPx: availableWidthPx)
    }

    func contentHeightPoints() -> Double {
        previewGeometry().contentHeightPx
    }

    /// Seed custom fields from core-resolved defaults when switching to custom in settings.
    static func customDraft(from layout: DocumentPageLayout) -> DocumentPageLayout {
        let resolved = resolve(layout)
        let geometry = resolved.resolvedGeometry()
        return DocumentPageLayout(
            preset: .custom,
            widthMm: layout.widthMm ?? geometry.widthMm,
            heightMm: layout.heightMm ?? geometry.heightMm,
            marginTopMm: layout.marginTopMm ?? geometry.marginTopMm,
            marginBottomMm: layout.marginBottomMm ?? geometry.marginBottomMm,
            marginLeftMm: layout.marginLeftMm ?? geometry.marginLeftMm,
            marginRightMm: layout.marginRightMm ?? geometry.marginRightMm,
            bodySizePt: layout.bodySizePt ?? resolved.bodySizePt
        )
    }

    private enum CodingKeys: String, CodingKey {
        case preset
        case widthMm, heightMm
        case marginTopMm, marginBottomMm, marginLeftMm, marginRightMm
        case bodySizePt
    }
}

/// Core `ResolvedPageGeometry` JSON shape.
struct ResolvedPageGeometry: Codable, Equatable, Sendable {
    var widthMm: Int
    var heightMm: Int
    var marginTopMm: Int
    var marginBottomMm: Int
    var marginLeftMm: Int
    var marginRightMm: Int
    var contentWidthMm: Int
    var contentHeightMm: Int

    init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        widthMm = try container.decodeFlexibleInt(forKey: .widthMm)
        heightMm = try container.decodeFlexibleInt(forKey: .heightMm)
        marginTopMm = try container.decodeFlexibleInt(forKey: .marginTopMm)
        marginBottomMm = try container.decodeFlexibleInt(forKey: .marginBottomMm)
        marginLeftMm = try container.decodeFlexibleInt(forKey: .marginLeftMm)
        marginRightMm = try container.decodeFlexibleInt(forKey: .marginRightMm)
        contentWidthMm = try container.decodeFlexibleInt(forKey: .contentWidthMm)
        contentHeightMm = try container.decodeFlexibleInt(forKey: .contentHeightMm)
    }

    private enum CodingKeys: String, CodingKey {
        case widthMm, heightMm
        case marginTopMm, marginBottomMm, marginLeftMm, marginRightMm
        case contentWidthMm, contentHeightMm
    }
}

/// Core `ResolvedPageTypography` JSON shape.
struct ResolvedPageTypography: Codable, Equatable, Sendable {
    var bodySizePt: Double
    var lineHeight: Double
    var h1Scale: Double
    var h2Scale: Double
    var h3Scale: Double
}

/// Core `ResolvedPagePreviewGeometry` JSON shape (screen/preview px).
struct ResolvedPagePreviewGeometry: Codable, Equatable, Sendable {
    var scale: Double
    var pageWidthPx: Double
    var pageHeightPx: Double
    var marginTopPx: Double
    var marginBottomPx: Double
    var marginLeftPx: Double
    var marginRightPx: Double
    var contentWidthPx: Double
    var contentHeightPx: Double
    var bodySizePx: Double
}

private extension KeyedDecodingContainer {
    func decodeFlexibleInt(forKey key: Key) throws -> Int {
        if let value = try decodeFlexibleIntIfPresent(forKey: key) {
            return value
        }
        throw DecodingError.keyNotFound(
            key,
            DecodingError.Context(codingPath: codingPath, debugDescription: "Expected number")
        )
    }

    func decodeFlexibleIntIfPresent(forKey key: Key) throws -> Int? {
        guard contains(key), try decodeNil(forKey: key) == false else { return nil }
        if let value = try? decode(Int.self, forKey: key) { return value }
        if let value = try? decode(Double.self, forKey: key) { return Int(value.rounded()) }
        return nil
    }

    func decodeFlexibleDoubleIfPresent(forKey key: Key) throws -> Double? {
        guard contains(key), try decodeNil(forKey: key) == false else { return nil }
        if let value = try? decode(Double.self, forKey: key) { return value }
        if let value = try? decode(Int.self, forKey: key) { return Double(value) }
        return nil
    }
}
