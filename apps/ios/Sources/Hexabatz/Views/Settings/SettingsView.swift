import SwiftUI

struct SettingsView: View {
    @Environment(SettingsStore.self) private var settings
    @Environment(AuthStore.self) private var auth
    @Environment(\.colorScheme) private var systemScheme
    @Environment(\.dismiss) private var dismiss

    @State private var apiURLDraft: String = ""
    @State private var apiURLError: String?
    @State private var isSigningOut = false
    @State private var isResettingLocal = false
    @State private var isConfirmingReset = false
    @State private var isPresentingGoogleDocs = false

    @Environment(DocumentStore.self) private var documentStore
    @Environment(EditorStore.self) private var editorStore

    private var colors: AppTheme.Palette {
        AppTheme.palette(for: resolvedScheme)
    }

    private var resolvedScheme: ColorScheme {
        switch settings.theme {
        case .light: .light
        case .dark: .dark
        case .system: systemScheme
        }
    }

    var body: some View {
        NavigationStack {
            List {
                Section {
                    Picker(
                        "Theme",
                        selection: Binding(
                            get: { settings.theme },
                            set: { settings.setTheme($0) }
                        )
                    ) {
                        ForEach(AppThemeMode.allCases) { mode in
                            Text(mode.displayName).tag(mode)
                        }
                    }
                    .pickerStyle(.segmented)
                    .listRowBackground(colors.surface)

                    Toggle(
                        "Word suggestions",
                        isOn: Binding(
                            get: { settings.wordSuggestionsEnabled },
                            set: { settings.setWordSuggestionsEnabled($0) }
                        )
                    )
                    .tint(colors.accentText)
                    .listRowBackground(colors.surface)
                } header: {
                    Text("Appearance")
                } footer: {
                    Text("Shows the keyboard suggestion bar while typing. Smart quotes stay off so Markdown is not altered.")
                        .foregroundStyle(colors.textMuted)
                }

                Section {
                    TextField("http://192.168.x.x:3001", text: $apiURLDraft)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                        .keyboardType(.URL)
                        .font(.body.monospaced())
                        .foregroundStyle(colors.textPrimary)
                        .onSubmit { saveAPIURL() }

                    if let apiURLError {
                        Text(apiURLError)
                            .font(.caption)
                            .foregroundStyle(colors.error)
                    }

                    MTButton(
                        title: "Save API URL",
                        style: .primary,
                        colors: colors,
                        action: saveAPIURL
                    )
                    .listRowInsets(EdgeInsets(
                        top: Spacing.sm,
                        leading: Spacing.lg,
                        bottom: Spacing.sm,
                        trailing: Spacing.lg
                    ))
                } header: {
                    Text("API")
                } footer: {
                    Text("NestJS origin without trailing slash. Paths use \(APIConfig.apiPathPrefix)/…")
                        .foregroundStyle(colors.textMuted)
                }
                .listRowBackground(colors.surface)

                Section {
                    MTButton(
                        title: isSigningOut ? "Signing out…" : "Sign out",
                        style: .danger,
                        isLoading: isSigningOut,
                        colors: colors
                    ) {
                        Task { await signOut() }
                    }
                    .listRowInsets(EdgeInsets(
                        top: Spacing.sm,
                        leading: Spacing.lg,
                        bottom: Spacing.sm,
                        trailing: Spacing.lg
                    ))
                } header: {
                    Text("Account")
                }
                .listRowBackground(colors.surface)

                Section {
                    Button {
                        isPresentingGoogleDocs = true
                    } label: {
                        HStack {
                            Label {
                                Text("Import / sync")
                            } icon: {
                                AppIcon(name: .fileText, size: 16)
                            }
                                .foregroundStyle(colors.textPrimary)
                            Spacer()
                            AppIcon(name: .chevronRight, size: 12)
                                .foregroundStyle(colors.textMuted)
                        }
                    }
                    .listRowBackground(colors.surface)
                } header: {
                    Text("Google Docs")
                } footer: {
                    Text("On-demand sync with Google Docs. Linking opens Google sign-in in the system browser.")
                        .foregroundStyle(colors.textMuted)
                }

                Section {
                    MTButton(
                        title: isResettingLocal ? "Resetting…" : "Reset local documents",
                        style: .danger,
                        isLoading: isResettingLocal,
                        colors: colors
                    ) {
                        isConfirmingReset = true
                    }
                    .listRowInsets(EdgeInsets(
                        top: Spacing.sm,
                        leading: Spacing.lg,
                        bottom: Spacing.sm,
                        trailing: Spacing.lg
                    ))
                } header: {
                    Text("Debug")
                } footer: {
                    Text("Wipes on-device Documents/{id} files and the SQLite registry/sync queue. Does not delete server data.")
                        .foregroundStyle(colors.textMuted)
                }
                .listRowBackground(colors.surface)
            }
            .scrollContentBackground(.hidden)
            .background(colors.background)
            .navigationTitle("Settings")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button("Done") { dismiss() }
                        .foregroundStyle(colors.accentText)
                }
            }
            .onAppear {
                // Prefer resolved origin (Secrets → Settings → default).
                apiURLDraft = APIConfig.baseURL.absoluteString
                apiURLError = nil
            }
            .sheet(isPresented: $isPresentingGoogleDocs) {
                GoogleDocsWizardView()
            }
            .alert("Reset local documents?", isPresented: $isConfirmingReset) {
                Button("Reset", role: .destructive) {
                    Task { await resetLocalDocuments() }
                }
                Button("Cancel", role: .cancel) {}
            } message: {
                Text("Removes local markdown files and the sync queue. Re-open documents to pull from the server.")
            }
        }
        .preferredColorScheme(preferredScheme)
    }

    private var preferredScheme: ColorScheme? {
        switch settings.theme {
        case .system: nil
        case .light: .light
        case .dark: .dark
        }
    }

    private func saveAPIURL() {
        if settings.setAPIBaseURLString(apiURLDraft) {
            apiURLDraft = settings.apiBaseURL.absoluteString
            apiURLError = nil
        } else {
            apiURLError = "Enter a valid URL with scheme and host (e.g. http://localhost:3001)."
        }
    }

    private func signOut() async {
        isSigningOut = true
        defer { isSigningOut = false }
        await auth.logout()
        dismiss()
    }

    private func resetLocalDocuments() async {
        isResettingLocal = true
        defer { isResettingLocal = false }
        do {
            await editorStore.reset()
            try await documentStore.resetLocalData()
            dismiss()
        } catch {
            apiURLError = error.localizedDescription
        }
    }
}
