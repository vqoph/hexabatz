import SwiftUI

/// Sheet form to create a document (title + optional metadata).
struct NewDocumentView: View {
    @Bindable var documentStore: DocumentStore
    @Environment(\.colorScheme) private var colorScheme
    @Environment(\.dismiss) private var dismiss

    @State private var title = ""
    @State private var author = ""
    @State private var language = "en"
    @State private var documentType = "publication"
    @State private var localError: String?

    private var colors: AppTheme.Palette {
        AppTheme.palette(for: colorScheme)
    }

    private var canSubmit: Bool {
        !title.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            && !documentStore.isSaving
    }

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    TextField("Title", text: $title)
                    TextField("Author", text: $author)
                    TextField("Language", text: $language)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                    
                    Picker("Type", selection: $documentType) {
                        Text("Publication — Full features").tag("publication")
                        Text("Plain — Basic markdown only").tag("plain")
                        Text("Poem — Verse-focused").tag("poem")
                    }
                } header: {
                    Text("Details")
                }

                if let localError {
                    Section {
                        Text(localError)
                            .foregroundStyle(colors.error)
                            .font(.footnote)
                    }
                }
            }
            .scrollContentBackground(.hidden)
            .background(colors.background.ignoresSafeArea())
            .navigationTitle("New document")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") {
                        documentStore.isPresentingNewDocument = false
                        dismiss()
                    }
                }
            }
            .safeAreaInset(edge: .bottom) {
                VStack(spacing: Spacing.md) {
                    MTButton(
                        title: documentStore.isSaving ? "Creating…" : "Create document",
                        style: .primary,
                        isLoading: documentStore.isSaving,
                        isDisabled: !canSubmit,
                        colors: colors
                    ) {
                        Task { await submit() }
                    }

                    MTButton(
                        title: "Cancel",
                        style: .secondary,
                        isDisabled: documentStore.isSaving,
                        colors: colors
                    ) {
                        documentStore.isPresentingNewDocument = false
                        dismiss()
                    }
                }
                .padding(Spacing.lg)
                .background(colors.background.opacity(0.95))
            }
        }
    }

    private func submit() async {
        localError = nil
        let trimmedTitle = title.trimmingCharacters(in: .whitespacesAndNewlines)
        let trimmedLanguage = language.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmedTitle.isEmpty else {
            localError = "Title is required"
            return
        }

        do {
            _ = try await documentStore.createDocument(
                title: trimmedTitle,
                author: author,
                language: trimmedLanguage.isEmpty ? "en" : trimmedLanguage,
                documentType: documentType
            )
            dismiss()
        } catch {
            localError = error.localizedDescription
        }
    }
}
