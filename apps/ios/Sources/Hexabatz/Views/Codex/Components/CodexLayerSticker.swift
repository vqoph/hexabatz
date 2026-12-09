import SwiftUI

struct CodexLayerSticker: View {
    let layer: CodexLayer
    @Environment(\.colorScheme) private var colorScheme

    var body: some View {
        AppIcon(name: layerIcon, size: 18)
            .foregroundStyle(stickerForeground)
            .frame(width: 34, height: 34)
            .background(stickerBackground)
            .clipShape(Circle())
            .overlay {
                Circle().stroke(stickerBorder, lineWidth: 1)
            }
            .shadow(color: .black.opacity(0.16), radius: 1, x: 0, y: 1)
            .shadow(color: .black.opacity(0.1), radius: 4, x: 0, y: 2)
            .rotationEffect(.degrees(layer == .fabula ? -9 : 10))
            .accessibilityLabel(layerLabel)
    }

    private var isDark: Bool { colorScheme == .dark }

    /// Web `.codex-layer-sticker--fabula` / `--sjuzhet`.
    private var stickerBackground: Color {
        switch layer {
        case .fabula: Color(hex: isDark ? 0x3f8a7a : 0x6eb8a8)
        case .sjuzhet: Color(hex: isDark ? 0xc56b4e : 0xe08a6a)
        }
    }

    private var stickerBorder: Color {
        switch layer {
        case .fabula: Color(hex: isDark ? 0x9ad4c6 : 0x2f6f63, opacity: isDark ? 0.35 : 0.4)
        case .sjuzhet: Color(hex: isDark ? 0xf0b49a : 0x9a4a32, opacity: isDark ? 0.32 : 0.4)
        }
    }

    private var stickerForeground: Color {
        Color(hex: isDark ? 0xf4efe6 : 0x1f1a14)
    }

    private var layerLabel: String {
        switch layer {
        case .fabula: "Fabula"
        case .sjuzhet: "Sjuzhet"
        }
    }

    private var layerIcon: AppIconName {
        switch layer {
        case .fabula: .bookOpen
        case .sjuzhet: .drama
        }
    }
}
