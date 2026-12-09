import SwiftUI

/// Sheet / slide-over for editing a single sidecar note (web `DocumentNotePanel` parity).
struct DocumentNotePanel: View {
    let note: ResolvedDocumentNote
    var isReadOnly: Bool = false
    var onClose: () -> Void
    var onSave: (String) -> Void
    var onDelete: () -> Void
    var onGoToCitation: (() -> Void)?

    @Environment(\.colorScheme) private var colorScheme
    @State private var draft: String = ""

    var body: some View {
        let colors = AppTheme.palette(for: colorScheme)

        NavigationStack {
            VStack(alignment: .leading, spacing: Spacing.md) {
                TextEditor(text: $draft)
                    .font(.body)
                    .scrollContentBackground(.hidden)
                    .padding(Spacing.sm)
                    .frame(minHeight: 220, maxHeight: .infinity)
                    .background(colors.surfaceElevated)
                    .clipShape(RoundedRectangle(cornerRadius: Radius.md, style: .continuous))
                    .overlay {
                        RoundedRectangle(cornerRadius: Radius.md, style: .continuous)
                            .stroke(colors.border, lineWidth: 1)
                    }
                    .disabled(isReadOnly)
                    .accessibilityLabel("Note body")

                if !isReadOnly || onGoToCitation != nil {
                    HStack(spacing: Spacing.sm) {
                        if !isReadOnly {
                            MTButton(
                                title: "Delete",
                                style: .danger,
                                colors: colors,
                                action: onDelete
                            )
                        }

                        if let onGoToCitation {
                            MTButton(
                                title: "Go to",
                                style: .secondary,
                                colors: colors,
                                action: onGoToCitation
                            )
                        }

                        if !isReadOnly {
                            MTButton(
                                title: "Save",
                                style: .primary,
                                colors: colors,
                                action: { onSave(draft) }
                            )
                        }
                    }
                }
            }
            .padding(Spacing.lg)
            .background(colors.background.ignoresSafeArea())
            .navigationTitle(panelTitle)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Close", action: onClose)
                }
            }
        }
        .onAppear {
            draft = note.body
        }
        .onChange(of: note.id) { _, _ in
            draft = note.body
        }
        .onChange(of: note.body) { oldBody, newBody in
            // Keep draft in sync with external body updates only if the user hasn't edited yet.
            if draft == oldBody {
                draft = newBody
            }
        }
    }

    private var panelTitle: String {
        var parts: [String] = []
        if let number = note.displayNumber {
            parts.append("Note \(number)")
        } else {
            parts.append("Note")
        }
        if note.scope.type == .chapter,
           let title = note.scope.chapterTitle?.trimmingCharacters(in: .whitespacesAndNewlines),
           !title.isEmpty
        {
            parts.append(title)
        }
        return parts.joined(separator: " · ")
    }
}
