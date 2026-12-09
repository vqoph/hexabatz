import SwiftUI

enum DocumentCardLayout {
    case grid
    case list
}

/// Plain-text / cover card preview when no server-rendered thumbnail is available.
struct DocumentListLegacyPreviewView: View {
    let title: String
    let author: String?
    let documentType: String
    let bodyExcerpt: String
    let typography: String
    let colors: AppTheme.Palette
    let layout: DocumentCardLayout

    private var previewTypographyFont: Font {
        let size: CGFloat = layout == .grid ? 11 : 7
        let family = DocumentTypography.resolve(typography)
        return Font(family.uiFont(ofSize: size))
    }

    var body: some View {
        Group {
            if layout == .grid {
                gridPreview
            } else {
                DocumentPreviewPageFrame(colors: colors, layout: layout) {
                    if documentType == "publication", !title.isEmpty {
                        DocumentCoverPreviewView(
                            title: title,
                            author: author,
                            typography: typography,
                            colors: colors,
                            layout: layout
                        )
                    } else {
                        excerptContent
                    }
                }
            }
        }
    }

    @ViewBuilder
    private var gridPreview: some View {
        if documentType == "publication", !title.isEmpty {
            DocumentCoverPreviewView(
                title: title,
                author: author,
                typography: typography,
                colors: colors,
                layout: layout
            )
        } else {
            excerptContent
                .padding(.horizontal, 16)
                .padding(.top, 20)
                .padding(.bottom, 16)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        }
    }

    @ViewBuilder
    private var excerptContent: some View {
        VStack(alignment: .leading, spacing: layout == .grid ? 10 : 3) {
            let preview = MarkdownPlainPreview.toPlainPreview(
                bodyExcerpt,
                collapseWhitespace: false
            )
            if !preview.isEmpty {
                Text(preview)
                    .font(previewTypographyFont)
                    .foregroundStyle(colors.textSecondary)
                    .lineLimit(layout == .grid ? 14 : 5)
                    .multilineTextAlignment(.leading)
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            } else {
                ForEach(0..<placeholderLineCount, id: \.self) { index in
                    RoundedRectangle(cornerRadius: 1, style: .continuous)
                        .fill(colors.border)
                        .frame(height: layout == .grid ? 8 : 4)
                        .frame(maxWidth: placeholderWidth(for: index))
                }
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    }

    private var placeholderLineCount: Int {
        layout == .grid ? 8 : 4
    }

    private func placeholderWidth(for index: Int) -> CGFloat {
        let fractions: [CGFloat] = [1, 0.92, 0.85, 0.7, 0.95, 0.6]
        let fraction = fractions[index % fractions.count]
        return layout == .grid ? 120 * fraction : 40 * fraction
    }
}
