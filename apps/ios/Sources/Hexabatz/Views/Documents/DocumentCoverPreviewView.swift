import SwiftUI

/// Publication cover fallback when list thumbnails are missing (matches web `CoverPreview`).
struct DocumentCoverPreviewView: View {
    let title: String
    let author: String?
    let typography: String
    let colors: AppTheme.Palette
    let layout: DocumentCardLayout

    private var resolvedTypography: DocumentTypography {
        DocumentTypography.resolve(typography)
    }

    private var titleFont: Font {
        let size: CGFloat = layout == .grid ? 24 : 11
        return Font(resolvedTypography.uiFont(ofSize: size, bold: true, italic: false))
    }

    private var authorFont: Font {
        let size: CGFloat = layout == .grid ? 16 : 8
        return Font(resolvedTypography.uiFont(ofSize: size))
    }

    var body: some View {
        VStack(spacing: 0) {
            Text(title)
                .font(titleFont)
                .foregroundStyle(colors.textPrimary)
                .multilineTextAlignment(.center)
                .lineLimit(layout == .grid ? 4 : 2)
                .padding(.horizontal, layout == .grid ? 12 : 4)

            if let author, !author.isEmpty {
                Rectangle()
                    .fill(colors.textSecondary.opacity(0.4))
                    .frame(width: layout == .grid ? 28 : 12, height: 1)
                    .padding(.vertical, layout == .grid ? 10 : 4)

                Text(author)
                    .font(authorFont)
                    .foregroundStyle(colors.textSecondary)
                    .multilineTextAlignment(.center)
                    .lineLimit(layout == .grid ? 2 : 1)
                    .tracking(layout == .grid ? 0.5 : 0.3)
                    .padding(.horizontal, layout == .grid ? 12 : 4)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .padding(layout == .grid ? EdgeInsets(top: 16, leading: 16, bottom: 24, trailing: 16) : EdgeInsets(top: 6, leading: 6, bottom: 8, trailing: 6))
    }
}
