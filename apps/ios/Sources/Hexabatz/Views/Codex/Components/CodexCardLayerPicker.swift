import SwiftUI

/// Layer segmented control for a Codex card (Unset / Fabula / Sjuzhet).
struct CodexCardLayerPicker: View {
    @Binding var layer: CodexLayer?
    let isReadOnly: Bool
    let colors: AppTheme.Palette

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.sm) {
            Text("Layer")
                .font(.caption.weight(.semibold))
                .foregroundStyle(colors.textSecondary)

            HStack(spacing: Spacing.sm) {
                layerOptionButton(
                    title: "Unset",
                    icon: .circle,
                    selected: layer == nil,
                    action: { layer = nil }
                )
                layerOptionButton(
                    title: "Fabula",
                    icon: .bookOpen,
                    selected: layer == .fabula,
                    action: { layer = .fabula }
                )
                layerOptionButton(
                    title: "Sjuzhet",
                    icon: .drama,
                    selected: layer == .sjuzhet,
                    action: { layer = .sjuzhet }
                )
            }
            .disabled(isReadOnly)
        }
    }

    private func layerOptionButton(
        title: String,
        icon: AppIconName,
        selected: Bool,
        action: @escaping () -> Void
    ) -> some View {
        Button(action: action) {
            HStack(spacing: 6) {
                AppIcon(name: icon, size: 13)
                Text(title)
                    .font(.caption.weight(.semibold))
                    .lineLimit(1)
            }
            .foregroundStyle(colors.textPrimary)
            .frame(maxWidth: .infinity)
            .padding(.vertical, 8)
            .padding(.horizontal, 6)
            .background(selected ? colors.accent.opacity(0.18) : colors.surface)
            .clipShape(RoundedRectangle(cornerRadius: 8, style: .continuous))
            .overlay {
                RoundedRectangle(cornerRadius: 8, style: .continuous)
                    .stroke(selected ? colors.accent.opacity(0.55) : colors.border, lineWidth: 1)
            }
        }
        .buttonStyle(.plain)
        .accessibilityLabel(title)
        .accessibilityAddTraits(selected ? .isSelected : [])
    }
}
