import SwiftUI

/// Tags section for the Codex card editor (selected chips, search/create, suggestions).
struct CodexCardTagsEditor: View {
    @Binding var tags: [String]
    @Binding var tagInput: String
    let suggestions: [SuggestedCodexTag]
    let isLoadingSuggestions: Bool
    let isReadOnly: Bool
    let colors: AppTheme.Palette
    var onCommit: () -> Void

    private var selectedTagKeys: Set<String> {
        Set(tags.map(CodexTags.tagKey))
    }

    private var filteredSuggestions: [SuggestedCodexTag] {
        CodexTags.orderSuggested(
            CodexTags.filterSuggested(suggestions, query: tagInput)
                .filter { !selectedTagKeys.contains(CodexTags.tagKey($0.label)) }
        )
    }

    private var createTagState: (canCreate: Bool, label: String) {
        CodexTags.canCreateTagLabel(
            query: tagInput,
            selected: tags,
            suggestions: suggestions
        )
    }

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.sm) {
            Text("Tags")
                .font(.caption.weight(.semibold))
                .foregroundStyle(colors.textSecondary)

            if !tags.isEmpty {
                CodexChipFlowLayout(spacing: Spacing.xs) {
                    ForEach(tags, id: \.self) { tag in
                        Button {
                            removeTag(tag)
                        } label: {
                            HStack(spacing: 4) {
                                AppIcon(name: .check, size: 10)
                                Text(tag)
                                AppIcon(name: .x, size: 10)
                                    .opacity(0.7)
                            }
                            .font(.caption.weight(.semibold))
                            .padding(.horizontal, 10)
                            .padding(.vertical, 4)
                            .foregroundStyle(colors.textPrimary)
                            .background(colors.accent.opacity(0.42))
                            .clipShape(Capsule())
                            .overlay {
                                Capsule().stroke(colors.accent.opacity(0.75), lineWidth: 1)
                            }
                        }
                        .buttonStyle(.plain)
                        .accessibilityLabel("Remove tag \(tag)")
                        .disabled(isReadOnly)
                    }
                }
            }

            if !isReadOnly {
                HStack(spacing: Spacing.sm) {
                    TextField("Search or create a tag", text: $tagInput)
                        .textInputAutocapitalization(.words)
                        .autocorrectionDisabled()
                        .onSubmit(addTagFromInput)
                        .accessibilityLabel("Search or create Codex tag")
                    if createTagState.canCreate {
                        Button("Add", action: addTagFromInput)
                    }
                }
                .padding(Spacing.md)
                .background(colors.surfaceElevated)
                .clipShape(RoundedRectangle(cornerRadius: Radius.md, style: .continuous))
                .overlay {
                    RoundedRectangle(cornerRadius: Radius.md, style: .continuous)
                        .stroke(colors.border, lineWidth: 1)
                }

                VStack(alignment: .leading, spacing: Spacing.sm) {
                    if createTagState.canCreate {
                        Button(action: addTagFromInput) {
                            HStack(spacing: 4) {
                                AppIcon(name: .plus, size: 10)
                                Text("Create \"\(createTagState.label)\"")
                                    .lineLimit(1)
                            }
                            .font(.caption.weight(.semibold))
                            .padding(.horizontal, 10)
                            .padding(.vertical, 4)
                            .foregroundStyle(colors.textPrimary)
                            .background(colors.surface)
                            .clipShape(Capsule())
                            .overlay {
                                Capsule()
                                    .strokeBorder(
                                        colors.borderStrong,
                                        style: StrokeStyle(lineWidth: 1, dash: [4, 3])
                                    )
                            }
                        }
                        .buttonStyle(.plain)
                        .accessibilityLabel("Create tag \(createTagState.label)")
                    }

                    HStack(spacing: Spacing.xs) {
                        Text("Suggestions")
                            .font(.caption2.weight(.semibold))
                            .foregroundStyle(colors.textMuted)
                        if isLoadingSuggestions {
                            ProgressView()
                                .controlSize(.mini)
                        }
                    }

                    if filteredSuggestions.isEmpty, !isLoadingSuggestions, !createTagState.canCreate {
                        Text("No matching tags")
                            .font(.caption)
                            .foregroundStyle(colors.textMuted)
                    } else {
                        CodexChipFlowLayout(spacing: Spacing.xs) {
                            ForEach(filteredSuggestions, id: \.label) { item in
                                Button {
                                    addTag(item.label)
                                    tagInput = ""
                                } label: {
                                    Text(item.label)
                                        .font(.caption.weight(.semibold))
                                        .padding(.horizontal, 10)
                                        .padding(.vertical, 4)
                                        .foregroundStyle(colors.textPrimary)
                                        .background(suggestionBackground(for: item))
                                        .clipShape(Capsule())
                                        .overlay {
                                            Capsule()
                                                .strokeBorder(
                                                    suggestionBorder(for: item),
                                                    style: StrokeStyle(
                                                        lineWidth: 1,
                                                        dash: item.fromPostIt == true ? [4, 3] : []
                                                    )
                                                )
                                        }
                                }
                                .buttonStyle(.plain)
                                .accessibilityLabel("Add tag \(item.label)")
                            }
                        }
                    }
                }
            }
        }
    }

    private func suggestionBackground(for item: SuggestedCodexTag) -> Color {
        if item.alreadyInDocument == true {
            return colors.textSecondary.opacity(0.12)
        }
        if item.fromPostIt == true {
            return colors.accent.opacity(0.18)
        }
        return colors.accent.opacity(0.28)
    }

    private func suggestionBorder(for item: SuggestedCodexTag) -> Color {
        if item.alreadyInDocument == true {
            return colors.textSecondary.opacity(0.4)
        }
        return colors.accent.opacity(0.55)
    }

    private func addTagFromInput() {
        let state = createTagState
        // Prefer create validation; still allow Enter when the query matches a filtered chip.
        if state.canCreate {
            addTag(state.label)
            tagInput = ""
            return
        }
        if let match = filteredSuggestions.first {
            addTag(match.label)
            tagInput = ""
        }
    }

    private func addTag(_ raw: String) {
        let label = CodexTags.normalizeTagLabel(raw)
        guard CodexTags.isAssignableTagLabel(label) else { return }
        let key = CodexTags.tagKey(label)
        guard !tags.contains(where: { CodexTags.tagKey($0) == key }) else { return }
        tags.append(label)
        onCommit()
    }

    private func removeTag(_ tag: String) {
        let key = CodexTags.tagKey(tag)
        tags.removeAll { CodexTags.tagKey($0) == key }
        onCommit()
    }
}
