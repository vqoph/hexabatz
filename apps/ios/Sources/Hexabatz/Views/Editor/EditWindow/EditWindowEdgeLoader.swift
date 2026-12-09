import SwiftUI

/// Compact edge loader shown while the sliding window remounts a neighboring slot.
struct EditWindowEdgeLoader: View {
    var edge: DocumentEditorController.WindowEdgeLoad

    var body: some View {
        HStack(spacing: Spacing.sm) {
            ProgressView()
                .controlSize(.small)
            Text(edge == .top ? "Loading previous…" : "Loading next…")
                .font(.footnote)
        }
        .padding(.horizontal, Spacing.md)
        .padding(.vertical, Spacing.sm)
        .background(.regularMaterial, in: Capsule())
        .shadow(color: .black.opacity(0.12), radius: 6, y: 2)
        .accessibilityLabel(edge == .top ? "Loading previous section" : "Loading next section")
    }
}
