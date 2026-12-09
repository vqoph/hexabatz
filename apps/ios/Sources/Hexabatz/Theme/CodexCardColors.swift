import SwiftUI

/// Paper bg/border hex + palette rules from bundled `Resources/Codex/colors.json`
/// (copied from `packages/shared-assets/codex/colors.json` via `npm run copy:fonts:ios`).
/// Token paint keys sit beside a `_rules` object (tokens, default, palettes by layer).
enum CodexCardColors {
    struct Style: Equatable {
        let backgroundHex: UInt32
        let borderHex: UInt32
    }

    private struct TokenModes: Decodable {
        struct Mode: Decodable {
            let bg: String
            let border: String
        }

        let light: Mode
        let dark: Mode
    }

    private struct ColorRules: Decodable {
        let tokens: [String]
        let `default`: String
        let palettes: [String: [String]]
    }

    private struct Loaded {
        let paint: [String: TokenModes]
        let rules: ColorRules
        let tokenSet: Set<String>
    }

    private static let loaded: Loaded = load()

    // MARK: - Paint

    static func style(for color: CodexCardColor, scheme: ColorScheme = .light) -> Style {
        let token =
            loaded.paint[color.rawValue]
            ?? loaded.paint[CodexCardColor.yellowDefault.rawValue]
        guard let token else {
            return Style(backgroundHex: 0xf5e6a8, borderHex: 0xc9b458)
        }
        let mode = scheme == .dark ? token.dark : token.light
        return Style(
            backgroundHex: parseHex(mode.bg) ?? 0xf5e6a8,
            borderHex: parseHex(mode.border) ?? 0xc9b458
        )
    }

    static func background(for color: CodexCardColor, scheme: ColorScheme = .light) -> Color {
        Color(hex: style(for: color, scheme: scheme).backgroundHex)
    }

    static func border(for color: CodexCardColor, scheme: ColorScheme = .light) -> Color {
        Color(hex: style(for: color, scheme: scheme).borderHex)
    }

    /// Resolves optional card color (nil → yellow) then returns paper colors.
    static func background(resolving color: CodexCardColor?, scheme: ColorScheme = .light) -> Color {
        background(for: CodexCardColor.resolve(color), scheme: scheme)
    }

    static func border(resolving color: CodexCardColor?, scheme: ColorScheme = .light) -> Color {
        border(for: CodexCardColor.resolve(color), scheme: scheme)
    }

    // MARK: - Rules (from `_rules`)

    static var knownTokens: Set<String> { loaded.tokenSet }

    static var defaultToken: CodexCardColor {
        CodexCardColor(rawValue: loaded.rules.default) ?? .yellow
    }

    static func paletteTokens(for layer: CodexLayer?) -> [CodexCardColor] {
        let key: String =
            switch layer {
            case .fabula: "fabula"
            case .sjuzhet: "sjuzhet"
            case nil: "unset"
            }
        let raw = loaded.rules.palettes[key] ?? loaded.rules.palettes["unset"] ?? []
        return raw.compactMap(CodexCardColor.init(rawValue:))
    }

    static func isValid(_ color: CodexCardColor?, for layer: CodexLayer?) -> Bool {
        guard let color, loaded.tokenSet.contains(color.rawValue) else { return false }
        return paletteTokens(for: layer).contains(color)
    }

    static func resolve(_ color: CodexCardColor?) -> CodexCardColor {
        guard let color, loaded.tokenSet.contains(color.rawValue) else {
            return defaultToken
        }
        return color
    }

    static func afterLayerChange(_ color: CodexCardColor?, layer: CodexLayer?) -> CodexCardColor {
        if isValid(color, for: layer), let color { return color }
        return defaultToken
    }

    // MARK: - Bundle load

    private static func load() -> Loaded {
        let fallback = Loaded(
            paint: [:],
            rules: ColorRules(
                tokens: CodexCardColor.allCases.map(\.rawValue),
                default: CodexCardColor.yellowDefault.rawValue,
                palettes: [
                    "unset": ["yellow", "cream", "sand", "mint", "lavender", "peach", "slate"],
                    "fabula": ["yellow", "seafoam", "teal", "sage", "sky", "indigo", "mist"],
                    "sjuzhet": ["yellow", "coral", "apricot", "rose", "terracotta", "amber", "blush"],
                ]
            ),
            tokenSet: Set(CodexCardColor.allCases.map(\.rawValue))
        )

        let url =
            Bundle.module.url(forResource: "colors", withExtension: "json", subdirectory: "Codex")
            ?? Bundle.module.url(forResource: "colors", withExtension: "json")
        guard let url else {
            print("CodexCardColors: missing Resources/Codex/colors.json — run npm run copy:fonts:ios")
            return fallback
        }
        guard let data = try? Data(contentsOf: url),
              let root = try? JSONSerialization.jsonObject(with: data) as? [String: Any]
        else {
            print("CodexCardColors: failed to read colors.json")
            return fallback
        }

        let decoder = JSONDecoder()
        var paint: [String: TokenModes] = [:]
        var rules: ColorRules?

        for (key, value) in root {
            guard JSONSerialization.isValidJSONObject(value as Any),
                  let chunk = try? JSONSerialization.data(withJSONObject: value)
            else { continue }
            if key == "_rules" {
                rules = try? decoder.decode(ColorRules.self, from: chunk)
                continue
            }
            if let modes = try? decoder.decode(TokenModes.self, from: chunk) {
                paint[key] = modes
            }
        }

        guard let rules else {
            print("CodexCardColors: colors.json missing `_rules` — using fallback palettes")
            return Loaded(paint: paint, rules: fallback.rules, tokenSet: fallback.tokenSet)
        }
        return Loaded(paint: paint, rules: rules, tokenSet: Set(rules.tokens))
    }

    /// Parses `#rrggbb` / `rrggbb` into a 24-bit RGB value.
    static func parseHex(_ raw: String) -> UInt32? {
        var s = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        if s.hasPrefix("#") { s.removeFirst() }
        guard s.count == 6, let value = UInt32(s, radix: 16) else { return nil }
        return value
    }
}
