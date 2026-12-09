import SwiftUI

/// Outer preview chrome with an inset mini-page rectangle (list/grid thumbnails).
struct DocumentPreviewPageFrame<Content: View>: View {
    let colors: AppTheme.Palette
    let layout: DocumentCardLayout
    @ViewBuilder let content: () -> Content

    @Environment(\.colorScheme) private var colorScheme

    private var frameInset: CGFloat {
        layout == .list ? 5 : 8
    }

    private var contentInset: CGFloat {
        layout == .list ? 3 : 4
    }

    private var pageBackground: Color {
        colorScheme == .dark ? Color(hex: 0x111827) : .white
    }

    private var pageCornerRadius: CGFloat {
        layout == .list ? 2 : 3
    }

    var body: some View {
        ZStack {
            colors.surfaceElevated

            RoundedRectangle(cornerRadius: pageCornerRadius, style: .continuous)
                .fill(pageBackground)
                .overlay(
                    RoundedRectangle(cornerRadius: pageCornerRadius, style: .continuous)
                        .stroke(colors.border.opacity(colorScheme == .dark ? 0.55 : 0.75), lineWidth: 0.5)
                )
                .shadow(color: .black.opacity(colorScheme == .dark ? 0.18 : 0.05), radius: 0.5, y: 0.5)
                .padding(frameInset)

            content()
                .padding(frameInset + contentInset)
        }
    }
}
