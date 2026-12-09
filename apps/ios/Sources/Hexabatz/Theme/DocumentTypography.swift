import CoreText
import UIKit

/// Stable OFL family ids for per-document editor typography (API + mobile).
/// Ids resolve via core (`ffiResolveDocumentTypographyId`); raw values must stay
/// in sync with `DOCUMENT_TYPOGRAPHY_IDS` in packages/core.
enum DocumentTypography: String, CaseIterable, Identifiable, Sendable {
    case literata = "literata"
    case sourceSerif4 = "source-serif-4"
    case libreBaskerville = "libre-baskerville"
    case inter = "inter"
    case sourceSans3 = "source-sans-3"
    case jetbrainsMono = "jetbrains-mono"

    static let `default`: DocumentTypography = .literata

    var id: String { rawValue }

    /// Picker label.
    var displayName: String {
        switch self {
        case .literata: return "Literata"
        case .sourceSerif4: return "Source Serif 4"
        case .libreBaskerville: return "Libre Baskerville"
        case .inter: return "Inter"
        case .sourceSans3: return "Source Sans 3"
        case .jetbrainsMono: return "JetBrains Mono"
        }
    }

    var categoryLabel: String {
        switch self {
        case .literata, .sourceSerif4, .libreBaskerville: return "Serif"
        case .inter, .sourceSans3: return "Sans"
        case .jetbrainsMono: return "Mono"
        }
    }

    /// PostScript names for bundled latin-subset faces (Fontsource).
    private var postScriptNames: (regular: String, bold: String, italic: String) {
        switch self {
        case .literata:
            return ("Literata-Regular", "Literata-Bold", "Literata-Italic")
        case .sourceSerif4:
            return ("SourceSerif4-Regular", "SourceSerif4-Bold", "SourceSerif4-Italic")
        case .libreBaskerville:
            return ("LibreBaskerville-Regular", "LibreBaskerville-Bold", "LibreBaskerville-Italic")
        case .inter:
            return ("Inter-Regular", "Inter-Bold", "Inter-Italic")
        case .sourceSans3:
            // Fontsource latin instances use this PS prefix; weights are still 400/700.
            return (
                "SourceSans3ExtraLight-Regular",
                "SourceSans3ExtraLight-Bold",
                "SourceSans3ExtraLight-Italic"
            )
        case .jetbrainsMono:
            return ("JetBrainsMono-Regular", "JetBrainsMono-Bold", "JetBrainsMono-Italic")
        }
    }

    private var resourceBasenames: [String] {
        [
            "\(rawValue)-400-normal",
            "\(rawValue)-700-normal",
            "\(rawValue)-400-italic",
        ]
    }

    static func resolve(_ raw: String?) -> DocumentTypography {
        let id = HexabatzCoreBridge.resolveDocumentTypographyId(raw)
        return DocumentTypography(rawValue: id) ?? .default
    }

    /// Registers bundled TTFs once (SPM `Bundle.module`). Safe to call repeatedly.
    static func registerBundledFontsIfNeeded() {
        registrationLock.lock()
        defer { registrationLock.unlock() }
        guard !didRegister else { return }
        didRegister = true
        for family in DocumentTypography.allCases {
            for base in family.resourceBasenames {
                guard let url = Bundle.module.url(forResource: base, withExtension: "ttf") else {
                    print("DocumentTypography: missing font resource \(base).ttf")
                    continue
                }
                var error: Unmanaged<CFError>?
                let ok = CTFontManagerRegisterFontsForURL(url as CFURL, .process, &error)
                if !ok {
                    let detail = error?.takeRetainedValue().localizedDescription ?? "unknown error"
                    print("DocumentTypography: failed to register \(base).ttf — \(detail)")
                }
            }
        }
    }

    /// Body font for the editor / highlighter baseline.
    func uiFont(ofSize size: CGFloat = 17) -> UIFont {
        Self.registerBundledFontsIfNeeded()
        if let font = UIFont(name: postScriptNames.regular, size: size) {
            return font
        }
        return fallbackSystemFont(ofSize: size)
    }

    /// Bold / italic faces for highlighter traits (avoids synthetic traits on custom fonts).
    func uiFont(ofSize size: CGFloat, bold: Bool, italic: Bool) -> UIFont {
        Self.registerBundledFontsIfNeeded()
        let names = postScriptNames
        let name: String
        switch (bold, italic) {
        case (true, true):
            // No bold-italic faces bundled — prefer italic, then bold, then regular.
            name = names.italic
        case (true, false):
            name = names.bold
        case (false, true):
            name = names.italic
        case (false, false):
            name = names.regular
        }
        if let font = UIFont(name: name, size: size) {
            return font
        }
        if bold, italic, let font = UIFont(name: names.bold, size: size) {
            return font
        }
        return uiFont(ofSize: size)
    }

    private func fallbackSystemFont(ofSize size: CGFloat) -> UIFont {
        switch self {
        case .literata, .sourceSerif4, .libreBaskerville:
            let base = UIFont.systemFont(ofSize: size)
            if let descriptor = base.fontDescriptor.withDesign(.serif) {
                return UIFont(descriptor: descriptor, size: size)
            }
            return base
        case .jetbrainsMono:
            let base = UIFont.systemFont(ofSize: size)
            if let descriptor = base.fontDescriptor.withDesign(.monospaced) {
                return UIFont(descriptor: descriptor, size: size)
            }
            return UIFont.monospacedSystemFont(ofSize: size, weight: .regular)
        case .inter, .sourceSans3:
            return UIFont.systemFont(ofSize: size)
        }
    }

    private static let registrationLock = NSLock()
    nonisolated(unsafe) private static var didRegister = false
}
