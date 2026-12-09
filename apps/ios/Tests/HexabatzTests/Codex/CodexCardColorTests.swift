import Foundation
import Testing
@testable import Hexabatz

@Suite("CodexCardColor")
struct CodexCardColorTests {
    @Test("palettes are ≤7 tokens with yellow shared")
    func paletteMembership() {
        #expect(CodexCardColor.paletteUnset.count <= 7)
        #expect(CodexCardColor.paletteFabula.count <= 7)
        #expect(CodexCardColor.paletteSjuzhet.count <= 7)
        #expect(CodexCardColor.paletteUnset.contains(.yellow))
        #expect(CodexCardColor.paletteFabula.contains(.yellow))
        #expect(CodexCardColor.paletteSjuzhet.contains(.yellow))

        #expect(CodexCardColor.palette(for: nil) == CodexCardColor.paletteUnset)
        #expect(CodexCardColor.palette(for: .fabula) == CodexCardColor.paletteFabula)
        #expect(CodexCardColor.palette(for: .sjuzhet) == CodexCardColor.paletteSjuzhet)
    }

    @Test("resolve defaults missing color to yellow")
    func resolveDefaults() {
        #expect(CodexCardColor.resolve(nil) == .yellow)
        #expect(CodexCardColor.resolve(.mint) == .mint)
        #expect(CodexCardColor.yellowDefault == .yellow)
    }

    @Test("afterLayerChange keeps valid colors and resets invalid to yellow")
    func afterLayerChange() {
        #expect(CodexCardColor.afterLayerChange(.yellow, layer: .fabula) == .yellow)
        #expect(CodexCardColor.afterLayerChange(.seafoam, layer: .fabula) == .seafoam)
        #expect(CodexCardColor.afterLayerChange(.cream, layer: .fabula) == .yellow)
        #expect(CodexCardColor.afterLayerChange(.coral, layer: .sjuzhet) == .coral)
        #expect(CodexCardColor.afterLayerChange(.indigo, layer: .sjuzhet) == .yellow)
        #expect(CodexCardColor.afterLayerChange(.sand, layer: nil) == .sand)
        #expect(CodexCardColor.afterLayerChange(.teal, layer: nil) == .yellow)
    }

    @Test("style hex matches shared-assets colors.json light tokens")
    func hexParity() {
        #expect(CodexCardColors.style(for: .yellow).backgroundHex == 0xf5e6a8)
        #expect(CodexCardColors.style(for: .yellow).borderHex == 0xc9b458)
        #expect(CodexCardColors.style(for: .cream).backgroundHex == 0xfff8dc)
        #expect(CodexCardColors.style(for: .cream).borderHex == 0xc9b078)
        #expect(CodexCardColors.style(for: .sand).backgroundHex == 0xedd5a0)
        #expect(CodexCardColors.style(for: .sand).borderHex == 0xb89858)
        #expect(CodexCardColors.style(for: .mint).backgroundHex == 0xc8f2d4)
        #expect(CodexCardColors.style(for: .mint).borderHex == 0x58b888)
        #expect(CodexCardColors.style(for: .lavender).backgroundHex == 0xddd0fa)
        #expect(CodexCardColors.style(for: .lavender).borderHex == 0x9078c8)
        #expect(CodexCardColors.style(for: .peach).backgroundHex == 0xffc8a8)
        #expect(CodexCardColors.style(for: .peach).borderHex == 0xd48858)
        #expect(CodexCardColors.style(for: .slate).backgroundHex == 0xd8dce8)
        #expect(CodexCardColors.style(for: .slate).borderHex == 0x7e8898)
        #expect(CodexCardColors.style(for: .seafoam).backgroundHex == 0xb0ebe4)
        #expect(CodexCardColors.style(for: .seafoam).borderHex == 0x3a9e8e)
        #expect(CodexCardColors.style(for: .teal).backgroundHex == 0xa8d8e4)
        #expect(CodexCardColors.style(for: .teal).borderHex == 0x3a8898)
        #expect(CodexCardColors.style(for: .sage).backgroundHex == 0xcce8b0)
        #expect(CodexCardColors.style(for: .sage).borderHex == 0x6aa858)
        #expect(CodexCardColors.style(for: .sky).backgroundHex == 0xb8daf8)
        #expect(CodexCardColors.style(for: .sky).borderHex == 0x4a90c8)
        #expect(CodexCardColors.style(for: .indigo).backgroundHex == 0xcfc4f2)
        #expect(CodexCardColors.style(for: .indigo).borderHex == 0x7068b8)
        #expect(CodexCardColors.style(for: .mist).backgroundHex == 0xd4e0e8)
        #expect(CodexCardColors.style(for: .mist).borderHex == 0x688898)
        #expect(CodexCardColors.style(for: .coral).backgroundHex == 0xffb8ac)
        #expect(CodexCardColors.style(for: .coral).borderHex == 0xd05850)
        #expect(CodexCardColors.style(for: .apricot).backgroundHex == 0xffd098)
        #expect(CodexCardColors.style(for: .apricot).borderHex == 0xd08840)
        #expect(CodexCardColors.style(for: .rose).backgroundHex == 0xf8bcd0)
        #expect(CodexCardColors.style(for: .rose).borderHex == 0xc86088)
        #expect(CodexCardColors.style(for: .terracotta).backgroundHex == 0xe8b898)
        #expect(CodexCardColors.style(for: .terracotta).borderHex == 0xc07048)
        #expect(CodexCardColors.style(for: .amber).backgroundHex == 0xf5d488)
        #expect(CodexCardColors.style(for: .amber).borderHex == 0xc89840)
        #expect(CodexCardColors.style(for: .blush).backgroundHex == 0xf0cce0)
        #expect(CodexCardColors.style(for: .blush).borderHex == 0xb07098)
        #expect(CodexCardColors.knownTokens.count == CodexCardColor.allCases.count)
    }

    @Test("dark style hex matches shared-assets colors.json dark tokens")
    func darkHexParity() {
        #expect(CodexCardColors.style(for: .yellow, scheme: .dark).backgroundHex == 0x6b5c32)
        #expect(CodexCardColors.style(for: .yellow, scheme: .dark).borderHex == 0xc4a84e)
        #expect(CodexCardColors.style(for: .cream, scheme: .dark).backgroundHex == 0x6e6640)
        #expect(CodexCardColors.style(for: .mint, scheme: .dark).backgroundHex == 0x355a45)
        #expect(CodexCardColors.style(for: .coral, scheme: .dark).backgroundHex == 0x6e4038)
        #expect(CodexCardColors.style(for: .blush, scheme: .dark).borderHex == 0xb07898)
    }
}
