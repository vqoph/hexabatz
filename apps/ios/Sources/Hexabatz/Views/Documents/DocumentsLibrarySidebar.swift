import SwiftUI

enum LibrarySort: String, CaseIterable, Identifiable {
    case lastModified
    case title
    case dateCreated
    case lastOpened

    var id: String { rawValue }

    var displayName: String {
        switch self {
        case .lastModified: "Last modified ↓"
        case .title: "Title A–Z"
        case .dateCreated: "Date created ↓"
        case .lastOpened: "Last opened ↓"
        }
    }
}

enum LibraryTypeFilter: String, CaseIterable, Identifiable {
    case all
    case publication
    case plain
    case poem

    var id: String { rawValue }

    var displayName: String {
        switch self {
        case .all: "All"
        case .publication: "Publication"
        case .plain: "Plain"
        case .poem: "Poem"
        }
    }
}

/// Library menu: sort, type filter, theme switcher, and Settings entry.
struct DocumentsLibrarySidebar: View {
    @Binding var sort: LibrarySort
    @Binding var typeFilter: LibraryTypeFilter
    var onOpenSettings: (() -> Void)?

    @Environment(\.colorScheme) private var colorScheme
    @Environment(\.slideoutSafeAreaInsets) private var slideoutSafeAreaInsets

    var body: some View {
        let colors = AppTheme.palette(for: colorScheme)

        VStack(alignment: .leading, spacing: 0) {
            header(colors: colors)

            ScrollView {
                LazyVStack(alignment: .leading, spacing: Spacing.xs) {
                    sectionLabel("Sort", colors: colors)
                    ForEach(LibrarySort.allCases) { option in
                        selectionRow(
                            title: option.displayName,
                            isSelected: sort == option,
                            colors: colors
                        ) {
                            sort = option
                        }
                    }

                    sectionLabel("Type", colors: colors)
                        .padding(.top, Spacing.md)
                    ForEach(LibraryTypeFilter.allCases) { option in
                        selectionRow(
                            title: option.displayName,
                            isSelected: typeFilter == option,
                            colors: colors
                        ) {
                            typeFilter = option
                        }
                    }
                }
                .padding(.horizontal, Spacing.md)
                .padding(.vertical, Spacing.sm)
            }

            bottomChrome(colors: colors)
        }
        .padding(.top, slideoutSafeAreaInsets.top)
        .padding(.bottom, slideoutSafeAreaInsets.bottom)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
        .background(colors.surface)
    }

    private func header(colors: AppTheme.Palette) -> some View {
        VStack(alignment: .leading, spacing: Spacing.xs) {
            Text("Library")
                .font(.headline)
                .foregroundStyle(colors.textPrimary)
            Text("Sort and filter documents")
                .font(.caption)
                .foregroundStyle(colors.textMuted)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(Spacing.lg)
        .overlay(alignment: .bottom) {
            Rectangle()
                .fill(colors.border)
                .frame(height: 1)
        }
    }

    private func selectionRow(
        title: String,
        isSelected: Bool,
        colors: AppTheme.Palette,
        action: @escaping () -> Void
    ) -> some View {
        Button(action: action) {
            HStack(spacing: Spacing.sm) {
                Text(title)
                    .font(.subheadline)
                    .foregroundStyle(isSelected ? colors.textPrimary : colors.textSecondary)
                Spacer(minLength: 0)
                if isSelected {
                    AppIcon(name: .check, size: 12)
                        .foregroundStyle(colors.accent)
                }
            }
            .padding(.vertical, Spacing.xs)
            .padding(.horizontal, Spacing.sm)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(isSelected ? .isSelected : [])
    }

    /// Theme control above Settings, matching web DocumentSidebar bottom chrome.
    private func bottomChrome(colors: AppTheme.Palette) -> some View {
        VStack(spacing: 0) {
            ThemeSwitcher()
                .padding(.horizontal, Spacing.lg)
                .padding(.top, Spacing.sm)
                .padding(.bottom, Spacing.sm)

            if let onOpenSettings {
                settingsFooter(colors: colors, action: onOpenSettings)
            }
        }
    }

    private func settingsFooter(colors: AppTheme.Palette, action: @escaping () -> Void) -> some View {
        VStack(spacing: 0) {
            Rectangle()
                .fill(colors.border)
                .frame(height: 1)

            Button(action: action) {
                HStack(spacing: Spacing.sm) {
                    AppIcon(name: .userRound, size: 16)
                    Text("Settings")
                        .font(.body.weight(.medium))
                    Spacer(minLength: 0)
                }
                .foregroundStyle(colors.textSecondary)
                .padding(.horizontal, Spacing.lg)
                .padding(.vertical, Spacing.md)
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel("Settings")
        }
    }

    private func sectionLabel(_ title: String, colors: AppTheme.Palette) -> some View {
        Text(title.uppercased())
            .font(.caption.weight(.semibold))
            .foregroundStyle(colors.textMuted)
            .padding(.vertical, Spacing.xs)
            .padding(.horizontal, Spacing.sm)
    }
}
