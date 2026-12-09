import SwiftUI

/// Round add FAB matching the library create button (`DocumentsView.fabButton`).
struct CodexAddNoteFab: View {
    let colors: AppTheme.Palette
    let defaultLayer: CodexLayer?
    let onCreate: (CodexLayer?) -> Void

    var body: some View {
        Button {
            onCreate(defaultLayer)
        } label: {
            AppIcon(name: .plus, size: 22)
                .foregroundStyle(.white)
                .frame(width: 56, height: 56)
                .background(colors.accent)
                .clipShape(Circle())
                .shadow(color: colors.accent.opacity(0.35), radius: 8, x: 0, y: 4)
        }
        .accessibilityLabel("Add Codex note")
    }
}
