import SwiftUI

/// Scroll-only outline + sidecar notes derived from the open document.
struct DocumentOutlineSidebar: View {
    let documentTitle: String
    let documentType: String
    let outline: DocumentOutline
    let resolvedNotes: ResolvedNotesResult
    var isReadOnly: Bool = false
    var onSelectLine: (Int) -> Void
    var onOpenNote: (String) -> Void
    var onCreateNote: () -> Void
    var onGoToNote: (String) -> Void
    var onBackToDocuments: (() -> Void)?
    var onOpenDocumentSettings: (() -> Void)?

    @Environment(\.colorScheme) private var colorScheme
    @Environment(\.slideoutSafeAreaInsets) private var slideoutSafeAreaInsets

    var body: some View {
        let colors = AppTheme.palette(for: colorScheme)

        VStack(alignment: .leading, spacing: 0) {
            header(colors: colors)

            ScrollView {
                LazyVStack(alignment: .leading, spacing: Spacing.xs) {
                    if HexabatzCoreBridge.canDocumentHaveChapters(documentType: documentType) {
                        sectionLabel("Outline", icon: .listTree, colors: colors)

                        if outline.headings.isEmpty {
                            Text("No headings yet")
                                .font(.caption)
                                .foregroundStyle(colors.textMuted)
                                .padding(.horizontal, Spacing.sm)
                                .padding(.bottom, Spacing.sm)
                        } else {
                            ForEach(outline.headings) { heading in
                                Button {
                                    onSelectLine(heading.line)
                                } label: {
                                    Text(headingLabel(heading))
                                        .font(.subheadline)
                                        .foregroundStyle(colors.textSecondary)
                                        .lineLimit(1)
                                        .frame(maxWidth: .infinity, alignment: .leading)
                                        .padding(.vertical, Spacing.xs)
                                        .padding(.leading, CGFloat(max(heading.level - 1, 0)) * 10 + Spacing.sm)
                                        .padding(.trailing, Spacing.sm)
                                        .contentShape(Rectangle())
                                }
                                .buttonStyle(.plain)
                            }
                        }
                    }

                    if HexabatzCoreBridge.canDocumentHaveNotes(documentType: documentType) {
                        notesHeader(colors: colors)
                            .padding(.top, Spacing.md)

                        notesSection(colors: colors)
                    }
                }
                .padding(.horizontal, Spacing.md)
                .padding(.vertical, Spacing.sm)
            }

            if let onOpenDocumentSettings {
                settingsFooter(colors: colors, action: onOpenDocumentSettings)
            }
        }
        .padding(.top, slideoutSafeAreaInsets.top)
        .padding(.bottom, slideoutSafeAreaInsets.bottom)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
        .background(colors.surface)
    }

    // MARK: - Notes

    private var citedGroups: [ResolvedNotesGroup] {
        resolvedNotes.groups.filter { !$0.cited.isEmpty }
    }

    private func notesHeader(colors: AppTheme.Palette) -> some View {
        HStack {
            sectionLabel("Notes", icon: .stickyNote, colors: colors)
            Spacer(minLength: 0)
            if !isReadOnly {
                Button("+ New") {
                    onCreateNote()
                }
                .font(.caption.weight(.semibold))
                .foregroundStyle(colors.accent)
                .padding(.trailing, Spacing.sm)
            }
        }
    }

    @ViewBuilder
    private func notesSection(colors: AppTheme.Palette) -> some View {
        if citedGroups.isEmpty {
            Text("No notes yet")
                .font(.caption)
                .foregroundStyle(colors.textMuted)
                .padding(.horizontal, Spacing.sm)
        } else {
            ForEach(Array(citedGroups.enumerated()), id: \.element.scopeKey) { _, group in
                if citedGroups.count > 1 {
                    Text(scopeLabel(group))
                        .font(.caption.weight(.medium))
                        .foregroundStyle(colors.textMuted)
                        .padding(.horizontal, Spacing.sm)
                        .padding(.top, Spacing.xs)
                }

                ForEach(group.cited) { note in
                    noteRow(
                        note: note,
                        colors: colors,
                        onGoTo: note.linkLines.first != nil
                            ? { onGoToNote(note.id) }
                            : nil
                    )
                }
            }
        }
    }

    private func noteRow(
        note: ResolvedDocumentNote,
        colors: AppTheme.Palette,
        onGoTo: (() -> Void)?
    ) -> some View {
        HStack(spacing: Spacing.xs) {
            Button {
                onOpenNote(note.id)
            } label: {
                HStack(spacing: Spacing.xs) {
                    if let number = note.displayNumber {
                        Text("\(number).")
                            .font(.subheadline.weight(.medium).monospacedDigit())
                            .foregroundStyle(colors.textSecondary)
                    }
                    AppIcon(name: .link2, size: 10)
                        .foregroundStyle(colors.accent)

                    Text(notePreview(note))
                        .font(.subheadline)
                        .foregroundStyle(colors.textSecondary)
                        .lineLimit(1)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.vertical, Spacing.xs)
                .padding(.horizontal, Spacing.sm)
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)

            if let onGoTo {
                Button(action: onGoTo) {
                    AppIcon(name: .locateFixed, size: 12)
                        .foregroundStyle(colors.accent)
                        .padding(Spacing.xs)
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Go to citation")
            }
        }
    }

    private func notePreview(_ note: ResolvedDocumentNote) -> String {
        let collapsed = note.body
            .replacingOccurrences(of: #"\s+"#, with: " ", options: .regularExpression)
            .trimmingCharacters(in: .whitespacesAndNewlines)
        return collapsed.isEmpty ? note.id : collapsed
    }

    private func scopeLabel(_ group: ResolvedNotesGroup) -> String {
        if group.scope.type == .chapter {
            let title = group.scope.chapterTitle?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
            return title.isEmpty ? "Chapter" : title
        }
        return "Document"
    }

    private func header(colors: AppTheme.Palette) -> some View {
        VStack(alignment: .leading, spacing: Spacing.xs) {
            if let onBackToDocuments {
                Button(action: onBackToDocuments) {
                    HStack(spacing: Spacing.xs) {
                        AppIcon(name: .arrowLeft, size: 14)
                        Text("Documents")
                            .font(.caption.weight(.medium))
                    }
                    .foregroundStyle(colors.accentText)
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Documents")
                .padding(.bottom, Spacing.xs)
            }

            Text(documentTitle.isEmpty ? "Document" : documentTitle)
                .font(.headline)
                .foregroundStyle(colors.textPrimary)
                .lineLimit(2)
            Text("Tap to scroll")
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

    private func settingsFooter(colors: AppTheme.Palette, action: @escaping () -> Void) -> some View {
        VStack(spacing: 0) {
            Rectangle()
                .fill(colors.border)
                .frame(height: 1)

            Button(action: action) {
                HStack(spacing: Spacing.sm) {
                    AppIcon(name: .settings, size: 16)
                    Text("Document settings")
                        .font(.body.weight(.medium))
                    Spacer(minLength: 0)
                }
                .foregroundStyle(colors.textSecondary)
                .padding(.horizontal, Spacing.lg)
                .padding(.vertical, Spacing.md)
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel("Document settings")
        }
    }

    private func sectionLabel(
        _ title: String,
        icon: AppIconName? = nil,
        colors: AppTheme.Palette
    ) -> some View {
        HStack(spacing: Spacing.xs) {
            if let icon {
                AppIcon(name: icon, size: 12)
            }
            Text(title.uppercased())
                .font(.caption.weight(.semibold))
        }
        .foregroundStyle(colors.textMuted)
        .padding(.vertical, Spacing.xs)
        .padding(.horizontal, Spacing.sm)
    }

    private func headingLabel(_ heading: OutlineHeading) -> String {
        let prefix = heading.type == .section ? "§ " : ""
        let title = heading.title.isEmpty ? "Chapter" : heading.title
        return prefix + title
    }
}

private extension ResolvedNotesGroup {
    var scopeKey: String {
        ScopeForLine.scopeKey(scope)
    }
}
