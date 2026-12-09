import SwiftUI

enum MTButtonStyle {
    case primary
    case secondary
    case danger
}

struct MTButton: View {
    var title: String
    var style: MTButtonStyle = .primary
    var isLoading: Bool = false
    var isDisabled: Bool = false
    var colors: AppTheme.Palette
    var action: () -> Void

    var body: some View {
        Button(action: action) {
            HStack(spacing: Spacing.sm) {
                if isLoading {
                    ProgressView()
                        .tint(foreground)
                }
                Text(title)
                    .font(.body.weight(.semibold))
            }
            .frame(maxWidth: .infinity)
            .padding(.vertical, Spacing.md)
            .padding(.horizontal, Spacing.lg)
            .foregroundStyle(foreground)
            .background(background)
            .overlay {
                if style == .secondary {
                    RoundedRectangle(cornerRadius: Radius.md, style: .continuous)
                        .stroke(colors.border, lineWidth: 1)
                }
            }
            .clipShape(RoundedRectangle(cornerRadius: Radius.md, style: .continuous))
        }
        .disabled(isDisabled || isLoading)
        .opacity(isDisabled || isLoading ? 0.55 : 1)
        .buttonStyle(.plain)
    }

    private var foreground: Color {
        switch style {
        case .primary, .danger:
            Color.white
        case .secondary:
            colors.textPrimary
        }
    }

    private var background: Color {
        switch style {
        case .primary:
            colors.accent
        case .secondary:
            colors.surface
        case .danger:
            colors.error
        }
    }
}
