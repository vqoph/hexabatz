import SwiftUI
import HexabatzCore

/// Per-document metadata (title, author, language, typography) — not app-wide settings.
struct DocumentSettingsView: View {
    @Bindable var editorStore: EditorStore
    @Environment(DocumentStore.self) private var documentStore
    @Environment(SettingsStore.self) private var settings
    @Environment(\.colorScheme) private var colorScheme
    @Environment(\.dismiss) private var dismiss

    @State private var titleDraft = ""
    @State private var authorDraft = ""
    @State private var languageDraft = "en"
    @State private var documentTypeDraft = "publication"
    @State private var typographyDraft = DocumentTypography.default
    @State private var pageLayoutDraft = DocumentPageLayout.default
    @State private var editorAddonsDraft = DocumentEditorAddons.default
    @State private var isSaving = false
    @State private var errorMessage: String?

    private var colors: AppTheme.Palette {
        AppTheme.palette(for: colorScheme)
    }

    private var canSave: Bool {
        !titleDraft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            && !isSaving
            && editorStore.documentId != nil
            && !editorStore.isReadOnly
    }

    private var showPageLayout: Bool {
        return HexabatzCoreBridge.canDocumentHavePagesView(documentType: documentTypeDraft)
    }

    private var typeChangeWarnings: [String]? {
        guard documentTypeDraft != editorStore.documentType else {
            return nil
        }

        var warnings: [String] = []
        let markdown = editorStore.content
        let notes = editorStore.notes

        // Check for notes when switching to plain (no notes allowed)
        if documentTypeDraft == "plain" && !notes.isEmpty {
            warnings.append("This document has notes which won't be accessible in plain type")
        }

        // Explicit Character separator avoids Sequence vs Collection split ambiguity under Swift 6.
        let lines = markdown.split(separator: Character("\n"), omittingEmptySubsequences: false).map(String.init)

        // Check for headings when switching to poem (no headings allowed)
        if documentTypeDraft == "poem" {
            let hasHeadings = lines.contains { line in
                let trimmed = line.drop(while: { $0 == " " || $0 == "\t" })
                let hashes = trimmed.prefix(while: { $0 == "#" }).count
                guard (1...6).contains(hashes) else { return false }
                let rest = trimmed.dropFirst(hashes)
                return rest.isEmpty || rest.first == " "
            }
            if hasHeadings {
                warnings.append("This document contains headings which are not supported in poem type")
            }
        }

        // Check for chapters when switching to plain or poem (only publication allows chapters)
        if documentTypeDraft == "plain" || documentTypeDraft == "poem" {
            let hasChapters = lines.contains { line in
                ChapterMarkerMarkdown.isChapterMarkerLine(line)
            }
            if hasChapters {
                warnings.append("Chapter markers will be hidden in this type")
            }
        }

        return warnings.isEmpty ? nil : warnings
    }

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    TextField("Title", text: $titleDraft)
                        .foregroundStyle(colors.textPrimary)
                    TextField("Author", text: $authorDraft)
                        .foregroundStyle(colors.textPrimary)
                    TextField("Language", text: $languageDraft)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                        .foregroundStyle(colors.textPrimary)
                } header: {
                    Text("Details")
                } footer: {
                    if editorStore.isReadOnly {
                        Text("This document is locked by another user. Metadata can’t be edited.")
                            .foregroundStyle(colors.textMuted)
                    }
                }
                .listRowBackground(colors.surface)

                Section {
                    Picker("Type", selection: $documentTypeDraft) {
                        Text("Publication — Full features").tag("publication")
                        Text("Plain — Basic markdown only").tag("plain")
                        Text("Poem — Verse-focused").tag("poem")
                    }
                    .foregroundStyle(colors.textPrimary)
                } header: {
                    Text("Document type")
                } footer: {
                    Text("Controls which formatting features are available in this document.")
                        .foregroundStyle(colors.textMuted)
                }
                .listRowBackground(colors.surface)

                if let warnings = typeChangeWarnings {
                    Section {
                        ForEach(warnings, id: \.self) { warning in
                            Label {
                                Text(warning)
                                    .font(.callout)
                                    .foregroundStyle(colors.textPrimary)
                            } icon: {
                                AppIcon(name: .triangleAlert, size: 14)
                                    .foregroundStyle(colors.warning)
                            }
                        }
                    } header: {
                        Text("Compatibility warnings")
                    }
                    .listRowBackground(colors.surface)
                }

                Section {
                    Picker("Typography", selection: $typographyDraft) {
                        ForEach(DocumentTypography.allCases) { family in
                            Text("\(family.displayName) · \(family.categoryLabel)")
                                .tag(family)
                        }
                    }
                    .foregroundStyle(colors.textPrimary)

                    Text("The quick brown fox jumps over the lazy dog.")
                        .font(Font(typographyDraft.uiFont(ofSize: 17)))
                        .foregroundStyle(colors.textMuted)
                        .frame(maxWidth: .infinity, alignment: .leading)
                } header: {
                    Text("Editor font")
                } footer: {
                    Text("Bundled OFL fonts used as the default body face in the editor.")
                        .foregroundStyle(colors.textMuted)
                }
                .listRowBackground(colors.surface)

                if showPageLayout {
                    Section {
                        Picker("Format", selection: $pageLayoutDraft.preset) {
                            ForEach(DocumentPageFormatPreset.allCases) { preset in
                                Text(preset.displayName).tag(preset)
                            }
                        }
                        .foregroundStyle(colors.textPrimary)
                        .onChange(of: pageLayoutDraft.preset) { _, newPreset in
                            if newPreset == .custom {
                                pageLayoutDraft = DocumentPageLayout.customDraft(from: pageLayoutDraft)
                            } else {
                                pageLayoutDraft = DocumentPageLayout(preset: newPreset)
                            }
                        }

                        let geometry = pageLayoutDraft.resolvedGeometry()
                        LabeledContent("Page size") {
                            Text("\(geometry.widthMm) × \(geometry.heightMm) mm")
                                .foregroundStyle(colors.textMuted)
                        }

                        if pageLayoutDraft.preset == .custom {
                            pageLayoutNumberField("Width (mm)", value: mmBinding(\.widthMm, fallback: geometry.widthMm))
                            pageLayoutNumberField("Height (mm)", value: mmBinding(\.heightMm, fallback: geometry.heightMm))
                            pageLayoutNumberField("Top margin (mm)", value: mmBinding(\.marginTopMm, fallback: geometry.marginTopMm))
                            pageLayoutNumberField("Bottom margin (mm)", value: mmBinding(\.marginBottomMm, fallback: geometry.marginBottomMm))
                            pageLayoutNumberField("Left margin (mm)", value: mmBinding(\.marginLeftMm, fallback: geometry.marginLeftMm))
                            pageLayoutNumberField("Right margin (mm)", value: mmBinding(\.marginRightMm, fallback: geometry.marginRightMm))
                        } else {
                            LabeledContent("Margins") {
                                Text("\(geometry.marginTopMm)/\(geometry.marginBottomMm)/\(geometry.marginLeftMm)/\(geometry.marginRightMm) mm")
                                    .foregroundStyle(colors.textMuted)
                            }
                        }
                    } header: {
                        Text("Destination format")
                    } footer: {
                        Text("Page size and margins for reader preview on web. Pocket book is the default for new documents.")
                            .foregroundStyle(colors.textMuted)
                    }
                    .listRowBackground(colors.surface)
                }

                Section {
                    Toggle("Math", isOn: $editorAddonsDraft.math)
                        .foregroundStyle(colors.textPrimary)
                } header: {
                    Text("Editor addons")
                } footer: {
                    Text("When enabled, inline and display math insert controls appear in the format toolbar.")
                        .foregroundStyle(colors.textMuted)
                }
                .listRowBackground(colors.surface)

                Section {
                    Picker(
                        "Note citations",
                        selection: Binding(
                            get: { settings.noteCitationStyle },
                            set: { settings.setNoteCitationStyle($0) }
                        )
                    ) {
                        ForEach(NoteCitationStyle.allCases) { style in
                            Text(style.displayName).tag(style)
                        }
                    }
                    .foregroundStyle(colors.textPrimary)
                } header: {
                    Text("Editor")
                } footer: {
                    Text("How cited notes appear in visual mode. Saved on this device; markdown keeps bare numbers.")
                        .foregroundStyle(colors.textMuted)
                }
                .listRowBackground(colors.surface)

                if let errorMessage {
                    Section {
                        Text(errorMessage)
                            .font(.footnote)
                            .foregroundStyle(colors.error)
                    }
                    .listRowBackground(colors.surface)
                }
            }
            .scrollContentBackground(.hidden)
            .background(colors.background)
            .navigationTitle("Document settings")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") { dismiss() }
                        .foregroundStyle(colors.accentText)
                }
                ToolbarItem(placement: .confirmationAction) {
                    if isSaving {
                        ProgressView()
                            .controlSize(.small)
                    } else {
                        Button("Save") {
                            Task { await save() }
                        }
                        .foregroundStyle(colors.accentText)
                        .disabled(!canSave)
                    }
                }
            }
            .onAppear {
                titleDraft = editorStore.title
                authorDraft = editorStore.author ?? ""
                languageDraft = editorStore.language
                documentTypeDraft = editorStore.documentType
                typographyDraft = DocumentTypography.resolve(editorStore.typography)
                pageLayoutDraft = editorStore.pageLayout
                editorAddonsDraft = editorStore.editorAddons
                errorMessage = nil
            }
            .disabled(isSaving)
        }
    }

    private func save() async {
        guard let documentId = editorStore.documentId else { return }
        let trimmedTitle = titleDraft.trimmingCharacters(in: .whitespacesAndNewlines)
        let trimmedAuthor = authorDraft.trimmingCharacters(in: .whitespacesAndNewlines)
        let trimmedLanguage = languageDraft.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmedTitle.isEmpty else {
            errorMessage = "Title is required"
            return
        }

        isSaving = true
        defer { isSaving = false }
        errorMessage = nil

        do {
            let updated = try await documentStore.patchDocument(
                id: documentId,
                title: trimmedTitle,
                author: trimmedAuthor.isEmpty ? "" : trimmedAuthor,
                language: trimmedLanguage.isEmpty ? "en" : trimmedLanguage,
                documentType: documentTypeDraft,
                typography: typographyDraft.rawValue,
                pageLayout: pageLayoutDraft.sanitizedForAPI(),
                editorAddons: editorAddonsDraft
            )
            editorStore.applyMetadata(
                title: updated.title,
                author: updated.author,
                language: updated.language,
                documentType: updated.documentType,
                typography: updated.typography,
                pageLayout: updated.pageLayout,
                editorAddons: updated.editorAddons
            )
            editorStore.document = updated
            dismiss()
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    private func pageLayoutNumberField(_ label: String, value: Binding<Int>) -> some View {
        TextField(label, value: value, format: .number)
            .keyboardType(.numberPad)
            .foregroundStyle(colors.textPrimary)
    }

    private func mmBinding(
        _ keyPath: WritableKeyPath<DocumentPageLayout, Int?>,
        fallback: Int
    ) -> Binding<Int> {
        Binding(
            get: { pageLayoutDraft[keyPath: keyPath] ?? fallback },
            set: { newValue in
                var draft = pageLayoutDraft
                draft[keyPath: keyPath] = newValue
                // Core clamps out-of-range mm on resolve — no Swift min/max mirrors.
                pageLayoutDraft = DocumentPageLayout.resolve(draft)
            }
        )
    }
}
