import Foundation
import Testing
@testable import Hexabatz

@Suite("CodexCardColors loader")
struct CodexCardColorsLoaderTests {
    @Test("parseHex accepts #rrggbb")
    func parseHex() {
        #expect(CodexCardColors.parseHex("#f5e6a8") == 0xf5e6a8)
        #expect(CodexCardColors.parseHex("c9b458") == 0xc9b458)
        #expect(CodexCardColors.parseHex("#fff") == nil)
        #expect(CodexCardColors.parseHex("not-hex") == nil)
    }

    @Test("bundled colors.json provides yellow light style")
    func bundledYellow() {
        let style = CodexCardColors.style(for: .yellow, scheme: .light)
        #expect(style.backgroundHex == 0xf5e6a8)
        #expect(style.borderHex == 0xc9b458)
        let dark = CodexCardColors.style(for: .yellow, scheme: .dark)
        #expect(dark.backgroundHex == 0x6b5c32)
        #expect(dark.borderHex == 0xc4a84e)
    }

    @Test("bundled colors.json `_rules` drive palettes despite paint sibling keys")
    func rulesPalettes() {
        #expect(CodexCardColors.knownTokens.contains("yellow"))
        #expect(CodexCardColors.paletteTokens(for: nil).map(\.rawValue).contains("slate"))
        #expect(CodexCardColors.paletteTokens(for: .fabula).map(\.rawValue).contains("seafoam"))
        #expect(CodexCardColors.paletteTokens(for: .sjuzhet).map(\.rawValue).contains("coral"))
        #expect(CodexCardColors.defaultToken == .yellow)
    }
}
