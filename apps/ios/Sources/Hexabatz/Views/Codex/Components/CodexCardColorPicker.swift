import SwiftUI

/// Post-it color swatches for a Codex card, filtered by the current layer palette.
struct CodexCardColorPicker: View {
    let layer: CodexLayer?
    @Binding var color: CodexCardColor
    let isReadOnly: Bool
    let colors: AppTheme.Palette
    var onCommit: () -> Void

    var body: some View {
        let palette = CodexCardColor.palette(for: layer)
        return VStack(alignment: .leading, spacing: Spacing.sm) {
            Text("Color")
                .font(.caption.weight(.semibold))
                .foregroundStyle(colors.textSecondary)

            HStack(spacing: Spacing.sm) {
                ForEach(palette) { token in
                    let selected = color == token
                    Button {
                        color = token
                        onCommit()
                    } label: {
                        Circle()
                            .fill(CodexCardColors.background(for: token))
                            .frame(width: 28, height: 28)
                            .overlay {
                                Circle()
                                    .stroke(
                                        selected ? colors.accent : CodexCardColors.border(for: token),
                                        lineWidth: selected ? 2.5 : 1
                                    )
                            }
                            .overlay {
                                if selected {
                                    AppIcon(name: .check, size: 12)
                                        .foregroundStyle(colors.textPrimary)
                                }
                            }
                    }
                    .buttonStyle(.plain)
                    .disabled(isReadOnly)
                    .accessibilityLabel("Color \(token.rawValue)")
                    .accessibilityAddTraits(selected ? .isSelected : [])
                }
            }
            .disabled(isReadOnly)
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Card color")
    }
}
