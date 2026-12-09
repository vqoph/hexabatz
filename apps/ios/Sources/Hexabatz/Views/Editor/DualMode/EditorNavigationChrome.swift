import SwiftUI

/// Top navigation actions for the document editor (replaces the system nav bar
/// so reading-chrome hide/show does not resize the text view safe area).
struct EditorNavigationChrome: View {
    @Binding var mode: EditorMode
    var colors: AppTheme.Palette
    var isModeSwitchEnabled: Bool
    var isHistoryEnabled: Bool
    var isSyncEnabled: Bool
    var isCodexEnabled: Bool
    var saveStatus: SaveStatus
    var hasUnsavedChanges: Bool
    var isAwaitingCloudSync: Bool
    var isUploading: Bool
    var onToggleOutline: () -> Void
    var onFind: () -> Void
    var onHistory: () -> Void
    var onCodex: () -> Void
    var onSync: () -> Void

    var body: some View {
        HStack(spacing: 4) {
            navButton(.menu, label: "Toggle outline", action: onToggleOutline)
            Spacer(minLength: 8)
            modeSwitcher
            if isCodexEnabled {
                navButton(.bookMarked, label: "Open Codex", action: onCodex)
            }
            navButton(.search, label: "Find in document", action: onFind)
            navButton(.history, label: "Version history", action: onHistory)
                .disabled(!isHistoryEnabled)
            CloudSyncButton(
                status: saveStatus,
                hasUnsavedChanges: hasUnsavedChanges,
                isAwaitingCloudSync: isAwaitingCloudSync,
                isUploading: isUploading,
                isInteractionEnabled: isSyncEnabled,
                colors: colors,
                onSync: onSync
            )
        }
        .padding(.horizontal, 10)
        .padding(.vertical, 6)
        // Opaque editor chrome — not translucent surfaceElevated / near-black background.
        .background(colors.chromeSurface)
        // Bar-local hit target (not the outer DualMode chrome VStack) so UITextView
        // cannot steal burger/find taps without a top exclusion dead band.
        .contentShape(Rectangle())
        .overlay(alignment: .bottom) {
            Rectangle()
                .fill(colors.border)
                .frame(height: 1)
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Document navigation")
    }

    /// Compact Aa / `</>` control — sits immediately before Codex in the trailing cluster.
    /// Painted size matches sibling `navButton` (36pt). `.buttonStyle(.plain)` only hits
    /// opaque content unless `contentShape` covers the full chip / control bounds.
    private var modeSwitcher: some View {
        HStack(spacing: 2) {
            modeChip(.visual) {
                Text("Aa")
                    .font(.subheadline.weight(.semibold))
            }
            modeChip(.source) {
                AppIcon(name: .codeXml, size: 14)
            }
        }
        .padding(2)
        .frame(height: 36)
        .background(colors.border.opacity(0.45))
        .clipShape(RoundedRectangle(cornerRadius: 7, style: .continuous))
        .contentShape(RoundedRectangle(cornerRadius: 7, style: .continuous))
        .opacity(isModeSwitchEnabled ? 1 : 0.4)
        .allowsHitTesting(isModeSwitchEnabled)
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Editor mode")
    }

    private func modeChip<Label: View>(
        _ value: EditorMode,
        @ViewBuilder label: () -> Label
    ) -> some View {
        let selected = mode == value
        return Button {
            mode = value
        } label: {
            label()
                .foregroundStyle(selected ? colors.textPrimary : colors.textMuted)
                .frame(minWidth: 28, maxHeight: .infinity)
                .padding(.horizontal, 6)
                .background {
                    if selected {
                        RoundedRectangle(cornerRadius: 5, style: .continuous)
                            .fill(colors.surface)
                    }
                }
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(value.title)
        .accessibilityAddTraits(selected ? .isSelected : [])
    }

    private func navButton(
        _ icon: AppIconName,
        label: String,
        action: @escaping () -> Void
    ) -> some View {
        Button(action: action) {
            AppIcon(name: icon, size: 18)
                .frame(width: 36, height: 36)
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .foregroundStyle(colors.textPrimary)
        .accessibilityLabel(label)
    }
}
