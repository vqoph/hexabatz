import SwiftUI

/// Icon + label theme control matching web `ThemeSwitcher` (non-compact).
struct ThemeSwitcher: View {
    @Environment(SettingsStore.self) private var settings
    @Environment(\.colorScheme) private var colorScheme

    private var isDarkChrome: Bool {
        colorScheme == .dark
    }

    var body: some View {
        HStack(spacing: 2) {
            ForEach(AppThemeMode.allCases) { mode in
                themeButton(mode)
            }
        }
        .padding(2)
        .background(trackBackground)
        .clipShape(RoundedRectangle(cornerRadius: Radius.md + 2, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: Radius.md + 2, style: .continuous)
                .stroke(trackBorder, lineWidth: 1)
        )
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Theme")
    }

    private func themeButton(_ mode: AppThemeMode) -> some View {
        let selected = settings.theme == mode

        return Button {
            settings.setTheme(mode)
        } label: {
            HStack(spacing: 6) {
                AppIcon(name: iconName(for: mode), size: 12)
                    .foregroundStyle(iconColor(for: mode, selected: selected))
                Text(mode.displayName)
                    .font(.caption.weight(.medium))
                    .foregroundStyle(labelColor(for: mode, selected: selected))
                    .lineLimit(1)
                    .minimumScaleFactor(0.8)
            }
            .frame(maxWidth: .infinity)
            .padding(.horizontal, 6)
            .padding(.vertical, 6)
            .background(selected ? selectedBackground : Color.clear)
            .clipShape(RoundedRectangle(cornerRadius: Radius.sm + 2, style: .continuous))
            .shadow(color: selected ? Color.black.opacity(0.06) : .clear, radius: 1, x: 0, y: 1)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(mode.displayName)
        .accessibilityAddTraits(selected ? .isSelected : [])
    }

    private var trackBackground: Color {
        isDarkChrome
            ? Color(hex: 0x1f2937, opacity: 0.6) // gray-800/60
            : Color(hex: 0xf3f4f6, opacity: 0.7) // gray-100/70
    }

    private var trackBorder: Color {
        isDarkChrome
            ? Color(hex: 0x374151, opacity: 0.8) // gray-700/80
            : Color(hex: 0xe5e7eb, opacity: 0.8) // gray-200/80
    }

    private var selectedBackground: Color {
        isDarkChrome
            ? Color(hex: 0x111827) // gray-900
            : Color.white
    }

    private func iconName(for mode: AppThemeMode) -> AppIconName {
        switch mode {
        case .system: .monitor
        case .light: .sun
        case .dark: .moon
        }
    }

    private func iconColor(for mode: AppThemeMode, selected: Bool) -> Color {
        switch mode {
        case .light:
            // amber-500 selected / amber-400/80 idle — matches web sun tint
            return selected ? Color(hex: 0xf59e0b) : Color(hex: 0xfbbf24, opacity: 0.8)
        case .dark:
            return selected
                ? Color(hex: 0x818cf8, opacity: 0.9) // indigo-400-ish
                : (isDarkChrome ? Color(hex: 0x9ca3af) : Color(hex: 0x6b7280))
        case .system:
            return labelColor(for: mode, selected: selected)
        }
    }

    private func labelColor(for mode: AppThemeMode, selected: Bool) -> Color {
        guard selected else {
            return isDarkChrome ? Color(hex: 0x9ca3af) : Color(hex: 0x6b7280) // gray-400 / gray-500
        }
        switch mode {
        case .light:
            return isDarkChrome ? Color(hex: 0xfbbf24) : Color(hex: 0xd97706) // amber-400 / amber-600
        case .dark:
            return isDarkChrome ? Color(hex: 0xa5b4fc) : Color(hex: 0x4f46e5) // indigo-300 / indigo-600
        case .system:
            return isDarkChrome ? Color(hex: 0xf3f4f6) : Color(hex: 0x1f2937) // gray-100 / gray-800
        }
    }
}
