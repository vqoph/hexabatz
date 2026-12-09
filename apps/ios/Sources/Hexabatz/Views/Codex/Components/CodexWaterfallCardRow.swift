import SwiftUI

enum CodexTiltVariant {
    case a
    case b
}

struct CodexWaterfallCardRow: View {
    let card: CodexCard
    let tiltVariant: CodexTiltVariant
    let colors: AppTheme.Palette
    var showLayerSticker: Bool = true

    @Environment(\.colorScheme) private var colorScheme

    /// Matches `CodexLayerSticker` frame + top-leading overhang.
    private static let layerStickerSize: CGFloat = 34
    private static let layerStickerOverhang: CGFloat = 6

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.sm) {
            // Match web CodexPostItCardFace: tags → title (if any) → excerpt.
            if !(card.tags ?? []).isEmpty {
                CodexTagsChips(tags: card.tags ?? [], colors: colors)
            }

            if hasTitle {
                Text(trimmedTitle)
                    .font(.headline)
                    .foregroundStyle(colors.textPrimary)
                    .lineLimit(2)
                    .frame(maxWidth: .infinity, alignment: .leading)
            }

            if !excerpt.isEmpty {
                Text(excerpt)
                    .font(hasTitle ? .subheadline : .body.weight(.medium))
                    .foregroundStyle(hasTitle ? colors.textSecondary : colors.textPrimary)
                    .lineLimit(hasTitle ? 3 : 6)
                    .frame(maxWidth: .infinity, alignment: .leading)
            }
        }
        .padding(.leading, contentLeadingPadding)
        .padding(.trailing, Spacing.md + 2)
        .padding(.top, contentTopPadding)
        .padding(.bottom, Spacing.md)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(CodexCardColors.background(resolving: card.color, scheme: colorScheme))
        .clipShape(Rectangle())
        .overlay {
            Rectangle()
                .stroke(CodexCardColors.border(resolving: card.color, scheme: colorScheme), lineWidth: 1)
        }
        .overlay(alignment: .topLeading) {
            if showsLayerSticker, let layer = card.layer {
                CodexLayerSticker(layer: layer)
                    .offset(x: -Self.layerStickerOverhang, y: -Self.layerStickerOverhang)
            }
        }
        .shadow(color: .black.opacity(0.12), radius: 1, x: 0, y: 1)
        .shadow(color: .black.opacity(0.08), radius: 5, x: 2, y: 4)
        .rotationEffect(.degrees(tiltVariant == .a ? -0.65 : 0.55))
    }

    private var showsLayerSticker: Bool {
        showLayerSticker && card.layer != nil
    }

    /// Keep tags/title/excerpt clear of the corner gomette footprint.
    private var contentLeadingPadding: CGFloat {
        let base = Spacing.md + 2
        guard showsLayerSticker else { return base }
        return max(base, Self.layerStickerSize - Self.layerStickerOverhang + Spacing.xs)
    }

    private var contentTopPadding: CGFloat {
        let base = Spacing.md
        guard showsLayerSticker else { return base }
        return max(base, Self.layerStickerSize - Self.layerStickerOverhang + Spacing.xs)
    }

    private var trimmedTitle: String {
        card.title.trimmingCharacters(in: .whitespacesAndNewlines)
    }

    private var hasTitle: Bool { !trimmedTitle.isEmpty }

    /// Web: longer excerpt when the card has no title (body leads the face).
    private var excerpt: String {
        let body = card.body
            .replacingOccurrences(of: "\\s+", with: " ", options: .regularExpression)
            .trimmingCharacters(in: .whitespacesAndNewlines)
        let maxLen = hasTitle ? 100 : 220
        guard body.count > maxLen else { return body }
        return String(body.prefix(maxLen))
    }
}
