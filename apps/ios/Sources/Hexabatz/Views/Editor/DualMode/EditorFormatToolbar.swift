import SwiftUI

/// Format chrome (format actions are visual-only; mode lives in top nav).
struct EditorFormatToolbar: View {
    var mode: EditorMode
    var isReadOnly: Bool
    var documentType: String = "publication"
    var editorAddons: DocumentEditorAddons = .default
    var canUndo: Bool = false
    var canRedo: Bool = false
    var onUndo: () -> Void = {}
    var onRedo: () -> Void = {}
    var onBold: () -> Void
    var onItalic: () -> Void
    var onStrikethrough: () -> Void = {}
    var onSuperscript: () -> Void = {}
    var onSubscript: () -> Void = {}
    var onUnderline: () -> Void = {}
    var onSmallcaps: () -> Void = {}
    var onInlineMath: () -> Void = {}
    var onDisplayMath: () -> Void = {}
    var onCitation: () -> Void = {}
    var onHeading: (Int) -> Void
    var onBulletList: () -> Void
    var onOrderedList: () -> Void
    var onDialogue: () -> Void
    var onBlockquote: () -> Void
    var onLink: () -> Void
    var onChapter: () -> Void
    var onNote: () -> Void = {}

    @State private var styleExpanded = false
    @State private var structureExpanded = false
    @State private var insertExpanded = false

    @Environment(\.colorScheme) private var colorScheme

    private var formatEnabled: Bool { !isReadOnly && mode == .visual }
    private var historyEnabled: Bool { !isReadOnly }
    private var insertEnabled: Bool { !isReadOnly }

    private struct FormatToolbarAction: Identifiable {
        let id: String
        let icon: AppIconName?
        let label: String?
        let accessibilityLabel: String
        let action: () -> Void
    }

    var body: some View {
        let colors = AppTheme.palette(for: colorScheme)
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 4) {
                historyButton(
                    .undo,
                    accessibilityLabel: "Undo",
                    enabled: historyEnabled && canUndo,
                    action: onUndo
                )
                historyButton(
                    .redo,
                    accessibilityLabel: "Redo",
                    enabled: historyEnabled && canRedo,
                    action: onRedo
                )
                Divider().frame(height: 18)

                Group {
                    actionGroup(expanded: $styleExpanded, actions: styleActions)
                    structureGroup
                    insertGroup
                    if editorAddons.math {
                        actionGroup(expanded: .constant(false), actions: mathActions)
                    }
                }
                .opacity(formatEnabled ? 1 : 0.4)
                .allowsHitTesting(formatEnabled)
            }
            .padding(.horizontal, 12)
            .padding(.vertical, 8)
        }
        .background(colors.chromeSurface)
        // Keep the horizontal ScrollView from expanding the bar's hit box vertically.
        .fixedSize(horizontal: false, vertical: true)
        .contentShape(Rectangle())
        .overlay(alignment: .bottom) {
            Rectangle()
                .fill(colors.border)
                .frame(height: 1)
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel(mode == .visual ? "Format toolbar" : "Format toolbar (visual mode only)")
    }

    // MARK: - Action groups

    private var styleActions: [FormatToolbarAction] {
        [
            FormatToolbarAction(id: "bold", icon: .bold, label: nil, accessibilityLabel: "Bold", action: onBold),
            FormatToolbarAction(id: "italic", icon: .italic, label: nil, accessibilityLabel: "Italic", action: onItalic),
            FormatToolbarAction(
                id: "underline",
                icon: .underline,
                label: nil,
                accessibilityLabel: "Underline",
                action: onUnderline
            ),
            FormatToolbarAction(
                id: "strike",
                icon: .strikethrough,
                label: nil,
                accessibilityLabel: "Strikethrough",
                action: onStrikethrough
            ),
            FormatToolbarAction(
                id: "sup",
                icon: .superscript,
                label: nil,
                accessibilityLabel: "Superscript",
                action: onSuperscript
            ),
            FormatToolbarAction(
                id: "sub",
                icon: .subscript,
                label: nil,
                accessibilityLabel: "Subscript",
                action: onSubscript
            ),
            FormatToolbarAction(
                id: "sc",
                icon: nil,
                label: "SC",
                accessibilityLabel: "Small caps",
                action: onSmallcaps
            ),
        ]
    }

    @ViewBuilder
    private var structureGroup: some View {
        let listActions = structureListActions
        let hasHeadings = HexabatzCoreBridge.canDocumentHaveHeadings(documentType: documentType)
        if hasHeadings || !listActions.isEmpty {
            if hasHeadings {
                let showExpand = listActions.count + 1 > 3
                let visibleLists = structureExpanded
                    ? listActions
                    : Array(listActions.prefix(max(0, min(listActions.count, 2))))
                headingMenuButton()
                ForEach(visibleLists) { action in
                    actionButton(action)
                }
                if showExpand {
                    expandToggle(isExpanded: $structureExpanded)
                }
            } else {
                actionGroup(expanded: $structureExpanded, actions: listActions)
            }
            Divider().frame(height: 18)
        }
    }

    private var structureListActions: [FormatToolbarAction] {
        var actions: [FormatToolbarAction] = [
            FormatToolbarAction(
                id: "bullet",
                icon: .list,
                label: nil,
                accessibilityLabel: "Bullet list",
                action: onBulletList
            ),
            FormatToolbarAction(
                id: "ordered",
                icon: .listOrdered,
                label: nil,
                accessibilityLabel: "Ordered list",
                action: onOrderedList
            ),
            FormatToolbarAction(
                id: "dialogue",
                icon: .messageSquare,
                label: nil,
                accessibilityLabel: "Dialogue",
                action: onDialogue
            ),
        ]
        if HexabatzCoreBridge.canDocumentHaveBlockquotes(documentType: documentType) {
            actions.append(
                FormatToolbarAction(
                    id: "quote",
                    icon: .quote,
                    label: nil,
                    accessibilityLabel: "Blockquote",
                    action: onBlockquote
                )
            )
        }
        return actions
    }

    private var insertActions: [FormatToolbarAction] {
        var actions: [FormatToolbarAction] = []
        if HexabatzCoreBridge.canDocumentHaveLinks(documentType: documentType) {
            actions.append(
                FormatToolbarAction(
                    id: "link",
                    icon: .link,
                    label: nil,
                    accessibilityLabel: "Insert link",
                    action: onLink
                )
            )
        }
        if HexabatzCoreBridge.canDocumentHaveNotes(documentType: documentType) {
            actions.append(
                FormatToolbarAction(
                    id: "note",
                    icon: .stickyNote,
                    label: nil,
                    accessibilityLabel: "Insert note",
                    action: onNote
                )
            )
        }
        if HexabatzCoreBridge.canDocumentHaveChapters(documentType: documentType) {
            actions.append(
                FormatToolbarAction(
                    id: "chapter",
                    icon: .bookPlus,
                    label: nil,
                    accessibilityLabel: "Insert chapter",
                    action: onChapter
                )
            )
        }
        actions.append(
            FormatToolbarAction(
                id: "citation",
                icon: .bookType,
                label: nil,
                accessibilityLabel: "Insert citation",
                action: onCitation
            )
        )
        return actions
    }

    @ViewBuilder
    private var insertGroup: some View {
        let actions = insertActions
        if !actions.isEmpty {
            Group {
                actionGroup(expanded: $insertExpanded, actions: actions)
            }
            .opacity(insertEnabled ? 1 : 0.4)
            .allowsHitTesting(insertEnabled)
        }
    }

    private var mathActions: [FormatToolbarAction] {
        [
            FormatToolbarAction(
                id: "inline-math",
                icon: .sigma,
                label: nil,
                accessibilityLabel: "Inline math",
                action: onInlineMath
            ),
            FormatToolbarAction(
                id: "display-math",
                icon: nil,
                label: "$$",
                accessibilityLabel: "Display math",
                action: onDisplayMath
            ),
        ]
    }

    @ViewBuilder
    private func actionGroup(expanded: Binding<Bool>, actions: [FormatToolbarAction]) -> some View {
        let showExpand = actions.count > 3
        let visible = expanded.wrappedValue ? actions : Array(actions.prefix(3))
        ForEach(visible) { action in
            actionButton(action)
        }
        if showExpand {
            expandToggle(isExpanded: expanded)
        }
        Divider().frame(height: 18)
    }

    private func actionButton(_ action: FormatToolbarAction) -> some View {
        formatButton(
            action.icon,
            label: action.label,
            accessibilityLabel: action.accessibilityLabel,
            action: action.action
        )
    }

    private func headingMenuButton() -> some View {
        Menu {
            Button("Heading 1") { onHeading(1) }
            Button("Heading 2") { onHeading(2) }
            Button("Heading 3") { onHeading(3) }
        } label: {
            Text("H")
                .font(.subheadline.weight(.semibold))
                .frame(minWidth: 28, minHeight: 28)
        }
        .disabled(!formatEnabled)
        .accessibilityLabel("Heading")
    }

    private func expandToggle(isExpanded: Binding<Bool>) -> some View {
        Button {
            isExpanded.wrappedValue.toggle()
        } label: {
            AppIcon(name: isExpanded.wrappedValue ? .chevronLeft : .chevronRight, size: 18)
                .frame(minWidth: 28, minHeight: 28)
        }
        .buttonStyle(.plain)
        .accessibilityLabel(isExpanded.wrappedValue ? "Show fewer format actions" : "Show more format actions")
    }

    private func historyButton(
        _ icon: AppIconName,
        accessibilityLabel: String,
        enabled: Bool,
        action: @escaping () -> Void
    ) -> some View {
        Button(action: action) {
            AppIcon(name: icon, size: 18)
                .frame(minWidth: 28, minHeight: 28)
        }
        .buttonStyle(.plain)
        .opacity(enabled ? 1 : 0.35)
        .disabled(!enabled)
        .accessibilityLabel(accessibilityLabel)
    }

    private func formatButton(
        _ icon: AppIconName? = nil,
        label: String? = nil,
        accessibilityLabel: String? = nil,
        enabled: Bool = true,
        action: @escaping () -> Void
    ) -> some View {
        Button(action: action) {
            if let label {
                Text(label)
                    .font(.subheadline.weight(.semibold))
                    .frame(minWidth: 28, minHeight: 28)
            } else if let icon {
                AppIcon(name: icon, size: 18)
                    .frame(minWidth: 28, minHeight: 28)
            }
        }
        .buttonStyle(.plain)
        .opacity(enabled ? 1 : 0.35)
        .disabled(!enabled)
        .accessibilityLabel(
            accessibilityLabel
                ?? label
                ?? icon.map { String(describing: $0) }
                ?? "Format"
        )
    }
}
