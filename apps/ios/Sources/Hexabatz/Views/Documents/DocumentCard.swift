import SwiftUI

// MARK: - Document card

struct DocumentCard: View {
    enum Layout {
        case grid
        case list
    }

    var document: Document
    var colors: AppTheme.Palette
    var layout: Layout
    var isSyncingGoogle: Bool = false
    var onOpen: () -> Void
    var onSyncGoogle: (() -> Void)?
    var onDuplicate: () -> Void
    var onDelete: () -> Void

    var body: some View {
        Group {
            switch layout {
            case .grid:
                gridContent
            case .list:
                listContent
            }
        }
    }

    private var gridContent: some View {
        VStack(alignment: .leading, spacing: 0) {
            Button(action: onOpen) {
                Color.clear
                    .aspectRatio(2 / 3, contentMode: .fit)
                    .overlay {
                        previewThumbnail
                            .frame(maxWidth: .infinity, maxHeight: .infinity)
                    }
                    .background(colors.chromeSurface)
                    .clipped()
                    .overlay {
                        Rectangle()
                            .stroke(colors.border, lineWidth: 1)
                    }
            }
            .buttonStyle(.plain)

            ZStack(alignment: .topTrailing) {
                Button(action: onOpen) {
                    VStack(alignment: .leading, spacing: 1) {
                        Text(document.title)
                            .font(.system(size: 12, weight: .semibold))
                            .foregroundStyle(colors.textPrimary)
                            .lineLimit(1)
                            .frame(maxWidth: .infinity, alignment: .leading)

                        Text(DocumentListFormatting.formatUpdatedAt(document.updatedAt))
                            .font(.system(size: 10))
                            .foregroundStyle(colors.textSecondary)
                            .lineLimit(1)
                    }
                    .padding(.trailing, 32)
                }
                .buttonStyle(.plain)

                menuButton
            }
            .padding(.top, Spacing.sm)
        }
    }

    private var listContent: some View {
        HStack(spacing: Spacing.md) {
            Button(action: onOpen) {
                HStack(spacing: Spacing.md) {
                    previewThumbnail
                        .frame(width: 56, height: 72)
                        .clipShape(RoundedRectangle(cornerRadius: Radius.sm, style: .continuous))
                        .overlay(
                            RoundedRectangle(cornerRadius: Radius.sm, style: .continuous)
                                .stroke(colors.border, lineWidth: 1)
                        )

                    VStack(alignment: .leading, spacing: 2) {
                        Text(document.title)
                            .font(.body.weight(.semibold))
                            .foregroundStyle(colors.textPrimary)
                            .lineLimit(2)
                            .multilineTextAlignment(.leading)

                        Text(listMetadataLine)
                            .font(.caption)
                            .foregroundStyle(colors.textSecondary)
                            .lineLimit(1)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)

            menuButton
        }
        .padding(Spacing.sm)
        .background(colors.surface)
        .clipShape(RoundedRectangle(cornerRadius: Radius.md, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: Radius.md, style: .continuous)
                .stroke(colors.border, lineWidth: 1)
        )
    }

    private var listMetadataLine: String {
        let date = DocumentListFormatting.formatUpdatedAt(document.updatedAt)
        if let author = document.author, !author.isEmpty {
            return "By \(author) · \(date)"
        }
        return date
    }

    private var previewThumbnail: some View {
        Group {
            if document.hasListThumbnail {
                DocumentListThumbnailView(
                    documentId: document.id,
                    lightPath: document.listThumbnailLightUrl,
                    darkPath: document.listThumbnailDarkUrl,
                    cacheToken: String(document.revision),
                    title: document.title,
                    author: document.author,
                    documentType: document.documentType,
                    bodyExcerpt: document.bodyExcerpt ?? "",
                    typography: document.typography,
                    colors: colors,
                    layout: layout == .grid ? .grid : .list
                )
            } else {
                DocumentListLegacyPreviewView(
                    title: document.title,
                    author: document.author,
                    documentType: document.documentType,
                    bodyExcerpt: document.bodyExcerpt ?? "",
                    typography: document.typography,
                    colors: colors,
                    layout: layout == .grid ? .grid : .list
                )
            }
        }
    }

    private var menuButton: some View {
        Menu {
            if let onSyncGoogle {
                Button(action: onSyncGoogle) {
                    Label {
                        Text(isSyncingGoogle ? "Syncing…" : "Sync with Google")
                    } icon: {
                        AppIcon(name: .refreshCw, size: 16)
                    }
                }
                .disabled(isSyncingGoogle)
            }
            Button(action: onDuplicate) {
                Label {
                    Text("Duplicate")
                } icon: {
                    AppIcon(name: .copy, size: 16)
                }
            }
            Button(role: .destructive, action: onDelete) {
                Label {
                    Text("Delete")
                } icon: {
                    AppIcon(name: .trash, size: 16)
                }
            }
        } label: {
            AppIcon(name: .ellipsis, size: 18)
                .foregroundStyle(colors.iconMuted)
                .frame(width: 32, height: 32)
                .contentShape(Rectangle())
        }
    }
}
