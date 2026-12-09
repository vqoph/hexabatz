import SwiftUI
import UIKit

/// Authenticated PNG list thumbnail (light/dark variants from the API).
struct DocumentListThumbnailView: View {
    let documentId: String
    let lightPath: String?
    let darkPath: String?
    let cacheToken: String
    let title: String
    let author: String?
    let documentType: String
    let bodyExcerpt: String
    let typography: String
    let colors: AppTheme.Palette
    let layout: DocumentCardLayout

    @Environment(\.colorScheme) private var colorScheme
    @State private var image: UIImage?
    @State private var loadFailed = false

    var body: some View {
        Group {
            if loadFailed {
                legacyFallback
            } else if let image {
                thumbnailImage(image)
            } else {
                loadingPlaceholder
            }
        }
        .task(id: loadTaskId) {
            await loadThumbnail()
        }
    }

    @ViewBuilder
    private var legacyFallback: some View {
        DocumentListLegacyPreviewView(
            title: title,
            author: author,
            documentType: documentType,
            bodyExcerpt: bodyExcerpt,
            typography: typography,
            colors: colors,
            layout: layout
        )
    }

    @ViewBuilder
    private func thumbnailImage(_ image: UIImage) -> some View {
        if layout == .grid {
            Image(uiImage: image)
                .resizable()
                .scaledToFill()
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
                .clipped()
        } else {
            DocumentPreviewPageFrame(colors: colors, layout: layout) {
                Image(uiImage: image)
                    .resizable()
                    .scaledToFit()
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
                    .padding(2)
            }
        }
    }

    @ViewBuilder
    private var loadingPlaceholder: some View {
        if layout == .grid {
            ProgressView()
                .controlSize(.small)
                .frame(maxWidth: .infinity, maxHeight: .infinity)
        } else {
            DocumentPreviewPageFrame(colors: colors, layout: layout) {
                ProgressView()
                    .controlSize(.small)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
            }
        }
    }

    private var loadTaskId: String {
        "\(documentId)-\(colorScheme == .dark ? "dark" : "light")-\(cacheToken)"
    }

    private var activePath: String? {
        if colorScheme == .dark {
            return darkPath ?? lightPath
        }
        return lightPath ?? darkPath
    }

    private var activeVariant: ListThumbnailVariant {
        colorScheme == .dark ? .dark : .light
    }

    private func loadThumbnail() async {
        // Keep the current image while reloading to avoid a ProgressView flash.
        loadFailed = false
        guard let path = activePath else {
            image = nil
            loadFailed = true
            return
        }
        do {
            let loaded = try await AuthenticatedThumbnailLoader.shared.load(
                relativePath: path,
                documentId: documentId,
                variant: activeVariant,
                cacheToken: cacheToken
            )
            if let loaded {
                image = loaded
                loadFailed = false
            } else {
                image = nil
                loadFailed = true
            }
        } catch {
            image = nil
            loadFailed = true
        }
    }
}
