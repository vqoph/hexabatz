import SwiftUI

/// Direction for the document editor jump FAB (scroll up → top, scroll down → bottom).
enum ScrollFabDirection: Equatable {
    case up
    case down

    var icon: AppIconName {
        switch self {
        case .up: .chevronUp
        case .down: .chevronDown
        }
    }

    var accessibilityLabel: String {
        switch self {
        case .up: "Jump to top"
        case .down: "Jump to bottom"
        }
    }
}

/// Round jump FAB matching the library create button (`DocumentsView.fabButton`).
struct ScrollDirectionFab: View {
    var direction: ScrollFabDirection
    var action: () -> Void

    @Environment(\.colorScheme) private var colorScheme

    var body: some View {
        let colors = AppTheme.palette(for: colorScheme)
        Button(action: action) {
            AppIcon(name: direction.icon, size: 22)
                .foregroundStyle(.white)
                .frame(width: 56, height: 56)
                .background(colors.accent)
                .clipShape(Circle())
                .shadow(color: colors.accent.opacity(0.35), radius: 8, x: 0, y: 4)
        }
        .accessibilityLabel(direction.accessibilityLabel)
    }
}
