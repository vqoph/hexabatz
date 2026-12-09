import SwiftUI

/// Top-level navigation: auth gate → documents list → document editor + outline slide-out.
struct RootView: View {
    @Environment(AuthStore.self) private var authStore
    @Environment(DocumentStore.self) private var documentStore
    @Environment(EditorStore.self) private var editorStore
    @Environment(SettingsStore.self) private var settingsStore
    @Environment(\.colorScheme) private var colorScheme
    @Environment(\.scenePhase) private var scenePhase

    @State private var isSlideoutPresented = false
    @State private var isPresentingSettings = false
    @State private var isPresentingDocumentSettings = false

    private var colors: AppTheme.Palette {
        AppTheme.palette(for: colorScheme)
    }

    var body: some View {
        @Bindable var documentStore = documentStore
        @Bindable var editorStore = editorStore

        Group {
            if authStore.isRestoringSession && !authStore.isAuthenticated {
                ProgressView("Restoring session…")
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .background(colors.background.ignoresSafeArea())
            } else if authStore.sessionRestoreFailed && !authStore.isAuthenticated {
                sessionRestoreFailedView
            } else if !authStore.isAuthenticated {
                NavigationStack {
                    LoginView()
                }
            } else if let document = documentStore.selectedDocument {
                documentShell(document: document, editorStore: editorStore)
            } else {
                DocumentsView(
                    documentStore: documentStore,
                    onOpenSettings: { isPresentingSettings = true }
                )
            }
        }
        .sheet(isPresented: $isPresentingSettings) {
            SettingsView()
                .environment(settingsStore)
                .environment(authStore)
                .environment(documentStore)
                .environment(editorStore)
        }
        .sheet(isPresented: $isPresentingDocumentSettings) {
            DocumentSettingsView(editorStore: editorStore)
                .environment(documentStore)
        }
        .onChange(of: authStore.isAuthenticated) { _, isAuthenticated in
            if !isAuthenticated {
                Task {
                    await editorStore.save()
                    documentStore.clearSelection()
                    await editorStore.reset()
                    isSlideoutPresented = false
                }
            }
        }
        .onChange(of: documentStore.selectedDocument?.id) { _, newId in
            isSlideoutPresented = false
            if newId == nil {
                Task {
                    await editorStore.save()
                    await editorStore.reset()
                }
            }
        }
        .onChange(of: scenePhase) { _, phase in
            if phase == .background, documentStore.selectedDocument != nil {
                Task { await editorStore.save() }
            }
            if phase == .active, documentStore.selectedDocument != nil {
                // Catch peer edits missed while suspended; restart the events stream if the SSE died.
                DocumentSyncEngine.shared.requestDrain(force: true)
                if let id = editorStore.documentId {
                    editorStore.startEventsSubscription(documentId: id)
                }
            }
        }
        .tint(colors.accent)
        .preferredColorScheme(preferredScheme)
    }

    private var preferredScheme: ColorScheme? {
        switch settingsStore.theme {
        case .system: nil
        case .light: .light
        case .dark: .dark
        }
    }

    // MARK: - Session restore failure

    private var sessionRestoreFailedView: some View {
        VStack(spacing: Spacing.xl) {
            VStack(alignment: .leading, spacing: Spacing.sm) {
                Text("Couldn’t restore session")
                    .font(.title2.weight(.bold))
                    .foregroundStyle(colors.textPrimary)
                Text(authStore.lastError ?? "The API did not respond in time.")
                    .font(.body)
                    .foregroundStyle(colors.textSecondary)
                Text(APIConfig.baseURL.absoluteString)
                    .font(.footnote.monospaced())
                    .foregroundStyle(colors.textMuted)
            }
            .frame(maxWidth: .infinity, alignment: .leading)

            VStack(spacing: Spacing.md) {
                MTButton(
                    title: "Retry",
                    style: .primary,
                    colors: colors
                ) {
                    Task { await authStore.restoreSession() }
                }
                MTButton(
                    title: "Sign out",
                    style: .secondary,
                    colors: colors
                ) {
                    authStore.abandonRestoredSession()
                }
            }
        }
        .padding(.horizontal, Spacing.xl)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(colors.background.ignoresSafeArea())
    }

    // MARK: - Document shell

    @ViewBuilder
    private func documentShell(
        document: Document,
        editorStore: EditorStore
    ) -> some View {
        @Bindable var editorStore = editorStore

        SlideoutContainer(isPresented: $isSlideoutPresented) {
            // Keep the sidebar mounted while the document is open so the burger
            // tap only animates the strip — recreating the tree on each open felt laggy.
            DocumentOutlineSidebar(
                documentTitle: editorStore.title.isEmpty ? document.title : editorStore.title,
                documentType: editorStore.documentType,
                outline: editorStore.outline,
                resolvedNotes: editorStore.resolvedNotes,
                isReadOnly: editorStore.isReadOnly,
                onSelectLine: { line in
                    editorStore.requestScroll(toLine: line)
                    isSlideoutPresented = false
                },
                onOpenNote: { noteId in
                    editorStore.openNotePanel(noteId: noteId)
                    isSlideoutPresented = false
                },
                onCreateNote: {
                    editorStore.createNote()
                    isSlideoutPresented = false
                },
                onGoToNote: { noteId in
                    _ = editorStore.goToNoteCitation(noteId: noteId)
                    isSlideoutPresented = false
                },
                onBackToDocuments: {
                    isSlideoutPresented = false
                    Task { await leaveDocument() }
                },
                onOpenDocumentSettings: {
                    isSlideoutPresented = false
                    isPresentingDocumentSettings = true
                }
            )
        } content: {
            NavigationStack {
                DocumentEditorView(
                    store: editorStore,
                    onToggleOutline: {
                        // Same transaction drives strip offset (no onChange lag).
                        withAnimation(.easeInOut(duration: 0.22)) {
                            isSlideoutPresented.toggle()
                        }
                    }
                )
                .task(id: document.id) {
                    editorStore.currentUserId = authStore.currentUser?.id
                    editorStore.onDocumentSaved = { [documentStore] saved in
                        documentStore.applyDocumentUpdate(saved)
                    }
                    DocumentSyncEngine.shared.onDocumentSynced = { [editorStore, documentStore] synced in
                        editorStore.applySyncedDocument(synced)
                        documentStore.applyDocumentUpdate(synced)
                    }
                    DocumentSyncEngine.shared.onRemoteDocumentPulled = { [editorStore, documentStore] pulled in
                        documentStore.applyDocumentUpdate(pulled)
                        Task { @MainActor in
                            await editorStore.applyPulledRemoteDocumentIfSafe(pulled)
                        }
                    }
                    DocumentSyncEngine.shared.onNetworkRestored = { [editorStore] in
                        guard let id = editorStore.documentId else { return }
                        // The events stream may have been waiting on reachability or a dead SSE socket.
                        editorStore.startEventsSubscription(documentId: id)
                    }
                    await editorStore.loadDocument(id: document.id)
                    // Warm outline while the doc is open so burger open does no sync work.
                    editorStore.setOutlineActive(true)
                    syncResolvedNotesActive(editorStore: editorStore)
                }
            }
        }
        .onChange(of: isSlideoutPresented) { _, _ in
            syncResolvedNotesActive(editorStore: editorStore)
        }
        .onChange(of: editorStore.activeNoteId) { _, _ in
            syncResolvedNotesActive(editorStore: editorStore)
        }
        .onDisappear {
            editorStore.setOutlineActive(false)
            editorStore.setResolvedNotesActive(false)
        }
    }

    /// Resolve notes only while the outline strip is open or a note panel is showing.
    private func syncResolvedNotesActive(editorStore: EditorStore) {
        editorStore.setResolvedNotesActive(
            isSlideoutPresented || editorStore.activeNoteId != nil
        )
    }

    private func leaveDocument() async {
        await editorStore.save()
        await editorStore.reset()
        documentStore.clearSelection()
        isSlideoutPresented = false
    }
}
