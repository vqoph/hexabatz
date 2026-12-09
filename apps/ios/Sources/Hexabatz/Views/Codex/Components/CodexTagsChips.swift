import SwiftUI

struct CodexTagsChips: View {
    let tags: [String]
    var colors: AppTheme.Palette

    var body: some View {
        CodexChipFlowLayout(spacing: 6) {
            ForEach(tags, id: \.self) { tag in
                tagChip(label: tag)
            }
        }
    }

    private func tagChip(label: String) -> some View {
        Text(label)
            .font(.caption.weight(.semibold))
            .padding(.horizontal, 10)
            .padding(.vertical, 4)
            .foregroundStyle(colors.textPrimary)
            .background(colors.accent.opacity(0.28))
            .clipShape(Capsule())
            .overlay {
                Capsule().stroke(colors.accent.opacity(0.55), lineWidth: 1)
            }
    }
}
