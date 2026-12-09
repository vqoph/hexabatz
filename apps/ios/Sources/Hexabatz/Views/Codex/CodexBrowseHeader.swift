import SwiftUI

/// Search field, browse-mode toggle, and optional help caption for the Codex waterfall.
struct CodexBrowseHeader: View {
    @Binding var searchQuery: String
    @Binding var browseMode: CodexBrowseMode
    let colors: AppTheme.Palette
    let canReorder: Bool
    let isReadOnly: Bool

    var body: some View {
        VStack(spacing: 0) {
            HStack(spacing: Spacing.sm) {
                AppIcon(name: .search, size: 16)
                    .foregroundStyle(colors.textMuted)
                TextField("Search cards…", text: $searchQuery)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
                    .accessibilityLabel("Search Codex cards")
            }
            .padding(.horizontal, Spacing.md)
            .padding(.vertical, Spacing.sm)
            .background(colors.surfaceElevated)
            .overlay(alignment: .bottom) {
                Rectangle().fill(colors.border).frame(height: 1)
            }

            HStack(spacing: Spacing.sm) {
                browseModeButton(.all, icon: .list, label: "All")
                browseModeButton(.fabulaNarration, icon: .bookOpen, label: "Fabula")
                browseModeButton(.sjuzhetNarration, icon: .drama, label: "Sjuzhet")
            }
            .padding(.horizontal, Spacing.md)
            .padding(.top, Spacing.sm)
            .padding(.bottom, Spacing.sm)
            .accessibilityElement(children: .contain)
            .accessibilityLabel("Browse")
            .accessibilityIdentifier("codex-browse-mode-toggle")

            if let help = browseMode.helpText(canReorder: canReorder, isReadOnly: isReadOnly) {
                Text(help)
                    .font(.caption)
                    .foregroundStyle(colors.textSecondary)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.horizontal, Spacing.md)
                    .padding(.bottom, Spacing.xs)
            }
        }
    }

    private func browseModeButton(
        _ mode: CodexBrowseMode,
        icon: AppIconName,
        label: String
    ) -> some View {
        let selected = browseMode == mode
        return Button {
            browseMode = mode
        } label: {
            AppIcon(name: icon, size: 16)
                .foregroundStyle(selected ? colors.accent : colors.textSecondary)
                .frame(width: 36, height: 36)
                .background(selected ? colors.accent.opacity(0.14) : colors.surface)
                .clipShape(RoundedRectangle(cornerRadius: 8, style: .continuous))
                .overlay {
                    RoundedRectangle(cornerRadius: 8, style: .continuous)
                        .stroke(selected ? colors.accent.opacity(0.55) : colors.border, lineWidth: 1)
                }
        }
        .buttonStyle(.plain)
        .accessibilityLabel(label)
        .accessibilityAddTraits(selected ? .isSelected : [])
        .accessibilityIdentifier("codex-browse-mode-\(mode.rawValue)")
    }
}
