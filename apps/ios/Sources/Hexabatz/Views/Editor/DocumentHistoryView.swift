import SwiftUI

/// Version history sheet: collapsible checkpoints with in-block line diff and restore.
struct DocumentHistoryView: View {
    @Bindable var history: DocumentHistoryStore
    var store: EditorStore
    var onClose: () -> Void

    @Environment(\.colorScheme) private var colorScheme
    @State private var isPresentingRestoreConfirm = false

    private var colors: AppTheme.Palette {
        AppTheme.palette(for: colorScheme)
    }

    /// Prefers live editor text so the diff matches what the user sees.
    private var currentBody: String {
        store.liveContentForPersist?() ?? store.content
    }

    private var currentCodex: CodexFile {
        store.codex
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: Spacing.lg) {
                    Text("Compare a previous checkpoint to the current document, then restore if needed.")
                        .font(.subheadline)
                        .foregroundStyle(colors.textSecondary)

                    listSection

                    if let restoreError = history.restoreError {
                        Text(restoreError)
                            .font(.footnote)
                            .foregroundStyle(colors.error)
                    }
                }
                .padding(Spacing.lg)
            }
            .background(colors.background.ignoresSafeArea())
            .navigationTitle("Version history")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Close", action: onClose)
                }
            }
            .alert("Restore this version?", isPresented: $isPresentingRestoreConfirm) {
                Button("Restore", role: .destructive) {
                    Task {
                        if await history.restore(into: store) {
                            onClose()
                        }
                    }
                }
                Button("Cancel", role: .cancel) {}
            } message: {
                Text(
                    "The current document will be replaced by revision " +
                        "\(history.selectedRevision.map(String.init) ?? "—"). " +
                        "A restore checkpoint is created automatically."
                )
            }
        }
    }

    @ViewBuilder
    private var listSection: some View {
        if history.isLoadingList {
            HStack(spacing: Spacing.sm) {
                ProgressView()
                    .controlSize(.small)
                Text("Loading versions…")
                    .font(.subheadline)
                    .foregroundStyle(colors.textMuted)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        } else if let listError = history.listError {
            ContentUnavailableView {
                Label {
                    Text("Couldn’t load history")
                } icon: {
                    AppIcon(name: .triangleAlert, size: 40)
                }
            } description: {
                Text(listError)
            }
            .frame(maxWidth: .infinity)
            .frame(minHeight: 160)
        } else if history.checkpoints.isEmpty {
            ContentUnavailableView {
                Label {
                    Text("No versions yet")
                } icon: {
                    AppIcon(name: .history, size: 40)
                }
            } description: {
                Text("Checkpoints appear after autosave or Save.")
            }
            .frame(maxWidth: .infinity)
            .frame(minHeight: 160)
        } else {
            VStack(spacing: Spacing.sm) {
                ForEach(history.checkpoints) { checkpoint in
                    checkpointBlock(checkpoint)
                }
            }
            .animation(.easeInOut(duration: 0.2), value: history.selectedRevision)
        }
    }

    private func checkpointBlock(_ checkpoint: DocumentRevisionCheckpoint) -> some View {
        let expanded = checkpoint.revision == history.selectedRevision
        return VStack(alignment: .leading, spacing: 0) {
            Button {
                Task {
                    if expanded {
                        withAnimation(.easeInOut(duration: 0.2)) {
                            history.collapse()
                        }
                    } else {
                        await history.select(
                            revision: checkpoint.revision,
                            currentBody: currentBody,
                            currentCodex: currentCodex
                        )
                    }
                }
            } label: {
                HStack(alignment: .top, spacing: Spacing.md) {
                    VStack(alignment: .leading, spacing: 2) {
                        HStack(spacing: Spacing.sm) {
                            Text(DocumentHistoryStore.label(for: checkpoint.kind))
                                .font(.subheadline.weight(.semibold))
                                .foregroundStyle(colors.textPrimary)
                            Spacer(minLength: 0)
                            Text("r\(checkpoint.revision)")
                                .font(.caption.monospacedDigit())
                                .foregroundStyle(colors.textMuted)
                            AppIcon(name: expanded ? .chevronUp : .chevronDown, size: 12)
                                .foregroundStyle(colors.textMuted)
                        }
                        Text(Self.formatTimestamp(checkpoint.createdAt))
                            .font(.caption)
                            .foregroundStyle(colors.textSecondary)
                    }
                }
                .padding(.horizontal, Spacing.md)
                .padding(.vertical, Spacing.md)
                .frame(maxWidth: .infinity, alignment: .leading)
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel(
                "\(DocumentHistoryStore.label(for: checkpoint.kind)), revision \(checkpoint.revision)"
            )
            .accessibilityHint(expanded ? "Collapse version details" : "Expand version details")
            .accessibilityAddTraits(expanded ? [.isSelected] : [])

            if expanded {
                VStack(alignment: .leading, spacing: Spacing.md) {
                    Divider()
                        .background(colors.border)

                    expandedDiffContent(
                        title: "Manuscript changes vs current",
                        hint: "Green lines are in the current document; red lines were removed since this checkpoint.",
                        noDiff: "No manuscript differences from the current document.",
                        summary: history.summary,
                        displayDiff: history.displayDiff
                    )

                    if store.canHaveCodex {
                        expandedDiffContent(
                            title: "Codex changes vs current",
                            hint: history.hasLoadedSnapshot && history.selectedCodex == nil
                                ? "This revision has no Codex snapshot (legacy). Diff compares an empty Codex to the current one."
                                : "Green lines are in the current Codex; red lines were removed since this checkpoint.",
                            noDiff: "No Codex differences from the current document.",
                            summary: history.codexSummary,
                            displayDiff: history.displayCodexDiff
                        )
                    }

                    MTButton(
                        title: "Restore this version",
                        style: .primary,
                        isLoading: history.isRestoring,
                        isDisabled: store.isReadOnly
                            || history.isRestoring
                            || history.isLoadingSnapshot
                            || history.selectedBody == nil,
                        colors: colors
                    ) {
                        isPresentingRestoreConfirm = true
                    }
                    .accessibilityLabel("Restore this version")
                }
                .padding(.horizontal, Spacing.md)
                .padding(.bottom, Spacing.md)
                .transition(.opacity.combined(with: .move(edge: .top)))
            }
        }
        .background(expanded ? colors.accentSoft : colors.surface)
        .overlay {
            RoundedRectangle(cornerRadius: Radius.md, style: .continuous)
                .stroke(expanded ? colors.accent.opacity(0.45) : colors.border, lineWidth: 1)
        }
        .clipShape(RoundedRectangle(cornerRadius: Radius.md, style: .continuous))
    }

    @ViewBuilder
    private func expandedDiffContent(
        title: String,
        hint: String,
        noDiff: String,
        summary: DocumentDiffSummary?,
        displayDiff: [DocumentDiffDisplayLine]
    ) -> some View {
        VStack(alignment: .leading, spacing: Spacing.sm) {
            HStack {
                Text(title)
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(colors.textPrimary)
                Spacer(minLength: 0)
                if let summary {
                    Text(verbatim: "+\(summary.additions) / −\(summary.deletions)")
                        .font(.caption.monospacedDigit())
                        .foregroundStyle(colors.textMuted)
                }
            }

            Text(hint)
                .font(.caption)
                .foregroundStyle(colors.textSecondary)

            if history.isLoadingSnapshot {
                HStack(spacing: Spacing.sm) {
                    ProgressView()
                        .controlSize(.small)
                    Text("Loading snapshot…")
                        .font(.subheadline)
                        .foregroundStyle(colors.textMuted)
                }
            } else if let snapshotError = history.snapshotError {
                Text(snapshotError)
                    .font(.footnote)
                    .foregroundStyle(colors.error)
            } else if let summary, summary.isEmpty {
                Text(noDiff)
                    .font(.subheadline)
                    .foregroundStyle(colors.textSecondary)
            } else {
                diffListing(displayDiff)
            }
        }
    }

    private func diffListing(_ rows: [DocumentDiffDisplayLine]) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            ForEach(Array(rows.enumerated()), id: \.offset) { _, row in
                switch row {
                case .collapse(let collapse):
                    Text("\(collapse.omittedCount) unchanged lines hidden")
                        .font(.caption.italic())
                        .foregroundStyle(colors.textMuted)
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, Spacing.xs)
                case .line(let line):
                    diffLineRow(line)
                }
            }
        }
        .padding(Spacing.sm)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(colors.surfaceElevated)
        .overlay {
            RoundedRectangle(cornerRadius: Radius.md, style: .continuous)
                .stroke(colors.border, lineWidth: 1)
        }
        .clipShape(RoundedRectangle(cornerRadius: Radius.md, style: .continuous))
    }

    private func diffLineRow(_ line: DocumentDiffLine) -> some View {
        let prefix: String = {
            switch line.kind {
            case .add: return "+"
            case .remove: return "−"
            case .equal: return " "
            }
        }()
        let background: Color = {
            switch line.kind {
            case .add: return colors.success.opacity(colorScheme == .dark ? 0.22 : 0.14)
            case .remove: return colors.error.opacity(colorScheme == .dark ? 0.22 : 0.12)
            case .equal: return .clear
            }
        }()
        let foreground: Color = {
            switch line.kind {
            case .add: return colors.success
            case .remove: return colors.error
            case .equal: return colors.textSecondary
            }
        }()

        return HStack(alignment: .top, spacing: Spacing.xs) {
            Text(prefix)
                .font(.caption.monospaced())
                .foregroundStyle(foreground.opacity(0.7))
                .frame(width: 12, alignment: .leading)
            Text(line.text.isEmpty ? " " : line.text)
                .font(.caption.monospaced())
                .foregroundStyle(foreground)
                .frame(maxWidth: .infinity, alignment: .leading)
                .textSelection(.enabled)
        }
        .padding(.horizontal, 4)
        .padding(.vertical, 1)
        .background(background)
    }

    private static func formatTimestamp(_ date: Date) -> String {
        date.formatted(date: .abbreviated, time: .shortened)
    }
}
