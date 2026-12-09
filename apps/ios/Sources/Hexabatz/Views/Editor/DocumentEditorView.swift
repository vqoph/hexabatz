import SwiftUI

/// Full-screen document editor with dual-mode WYSIWYG, format toolbar, and local-first autosave.
struct DocumentEditorView: View {
    var store: EditorStore
    var onToggleOutline: () -> Void = {}
    @Environment(\.colorScheme) private var colorScheme

    @State private var editorController = DocumentEditorController()
    @State private var findController = DocumentFindController()
    @State private var isPresentingChapterPrompt = false
    @State private var chapterTitleDraft = ""
    @State private var isPresentingChapterEditPrompt = false
    @State private var chapterEditLine = 1
    @State private var chapterEditTitleDraft = ""
    @State private var isPresentingTakeControlConfirm = false
    @State private var isPresentingLinkPrompt = false
    @State private var linkLabelDraft = "link"
    @State private var linkURLDraft = "https://"
    /// Snapshot of the conflict shown in the alert — survives Binding dismiss races.
    @State private var presentedConflict: DocumentConflictState?
    @State private var historyStore = DocumentHistoryStore()
    @State private var isPresentingHistory = false

    private var sync: DocumentSyncEngine { DocumentSyncEngine.shared }

    var body: some View {
        let colors = AppTheme.palette(for: colorScheme)
        withEditorDialogs(
            content: withEditorChrome(
                colors: colors,
                content: mainStack(colors: colors)
            )
        )
    }

    @ViewBuilder
    private func mainStack(colors: AppTheme.Palette) -> some View {
        Group {
            if store.isLoading {
                ProgressView("Loading document…")
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .background(colors.background)
            } else if let loadError = store.loadError {
                ContentUnavailableView {
                    Label {
                        Text("Couldn’t load document")
                    } icon: {
                        AppIcon(name: .triangleAlert, size: 40)
                    }
                } description: {
                    Text(loadError)
                }
                .background(colors.background)
            } else {
                VStack(spacing: 0) {
                    if let locked = store.lockedByOther {
                        lockBanner(locked: locked, colors: colors)
                    }
                    editorBody(colors: colors)
                }
            }
        }
    }

    private func withEditorChrome<Content: View>(
        colors: AppTheme.Palette,
        content: Content
    ) -> some View {
        content
            // System nav bar stays hidden — overlay chrome slides without resizing the text view.
            .toolbar(.hidden, for: .navigationBar)
            .navigationBarTitleDisplayMode(.inline)
            .background(colors.background)
            .onAppear {
                wireEditorController()
                editorController.bindMarkdown(store.content)
            }
            .onDisappear {
                editorController.flushDebouncedStorePropagation()
            }
            .onChange(of: store.content) { _, newValue in
                syncExternalContent(newValue)
            }
            .onChange(of: store.documentId) { _, _ in
                resetEditorForDocument()
            }
            .onChange(of: sync.activeConflict?.documentId) { _, _ in
                if let conflict = sync.activeConflict,
                   conflict.documentId == store.documentId
                {
                    presentedConflict = conflict
                }
            }
    }

    private func withEditorDialogs<Content: View>(content: Content) -> some View {
        content
            .alert("Insert chapter", isPresented: $isPresentingChapterPrompt) {
                TextField("Chapter title", text: $chapterTitleDraft)
                Button("Insert") {
                    editorController.insertChapter(title: chapterTitleDraft)
                }
                Button("Cancel", role: .cancel) {}
            } message: {
                Text("Adds a section marker in the markdown body.")
            }
            .alert("Edit chapter", isPresented: $isPresentingChapterEditPrompt) {
                TextField("Chapter title", text: $chapterEditTitleDraft)
                Button("Save") {
                    editorController.updateChapterTitle(
                        atLine: chapterEditLine,
                        title: chapterEditTitleDraft
                    )
                }
                Button("Cancel", role: .cancel) {}
            } message: {
                Text("Renames the chapter marker.")
            }
            .alert("Insert link", isPresented: $isPresentingLinkPrompt) {
                TextField("Label", text: $linkLabelDraft)
                TextField("URL", text: $linkURLDraft)
                Button("Insert") {
                    let trimmed = linkURLDraft.trimmingCharacters(in: .whitespacesAndNewlines)
                    guard let url = URL(string: trimmed),
                          DocumentEditorController.isSafeLinkURL(url)
                    else { return }
                    editorController.setLink(url: url, label: linkLabelDraft)
                }
                Button("Cancel", role: .cancel) {}
            } message: {
                Text("Inserts a markdown link into the document.")
            }
            .alert(
                "Revision conflict",
                isPresented: Binding(
                    get: { presentedConflict != nil },
                    set: { if !$0 { presentedConflict = nil } }
                )
            ) {
                Button("Keep local") {
                    guard let conflict = presentedConflict else { return }
                    presentedConflict = nil
                    Task {
                        store.applyResolvedLocalBody(conflict.localBody, revision: conflict.serverRevision)
                        await sync.resolveConflictKeepLocal(conflict)
                    }
                }
                Button("Keep server") {
                    guard let conflict = presentedConflict else { return }
                    presentedConflict = nil
                    Task {
                        if let serverDoc = await sync.resolveConflictKeepServer(conflict) {
                            store.applyResolvedServerDocument(serverDoc)
                        } else {
                            await store.reloadFromServer()
                        }
                    }
                }
                Button("Cancel", role: .cancel) {
                    presentedConflict = nil
                    if sync.activeConflict?.documentId == store.documentId {
                        sync.activeConflict = nil
                    }
                }
            } message: {
                Text(
                    "This document changed on the server (rev \(presentedConflict?.serverRevision ?? 0)). " +
                        "Choose which version to keep."
                )
            }
            .alert(
                "Edit lock lost",
                isPresented: Binding(
                    get: { sync.lockLostMessage != nil },
                    set: { if !$0 { sync.clearLockLost() } }
                )
            ) {
                Button("Reload") {
                    sync.clearLockLost()
                    Task { await store.reloadFromServer() }
                }
                Button("OK", role: .cancel) {
                    sync.clearLockLost()
                }
            } message: {
                Text(sync.lockLostMessage ?? "Another user holds the edit lock.")
            }
            .alert("Take control?", isPresented: $isPresentingTakeControlConfirm) {
                Button("Take control", role: .destructive) {
                    Task { await store.takeControl() }
                }
                Button("Cancel", role: .cancel) {}
            } message: {
                Text(
                    "The other user will lose the edit lock. Their unsaved changes may not upload."
                )
            }
            .sheet(item: activeNoteBinding) { note in
                DocumentNotePanel(
                    note: note,
                    isReadOnly: store.isReadOnly,
                    onClose: { store.closeNotePanel() },
                    onSave: { body in store.updateNoteBody(noteId: note.id, body: body) },
                    onDelete: { store.deleteNote(noteId: note.id) },
                    onGoToCitation: note.isLinked && note.linkLines.first != nil
                        ? {
                            _ = store.goToNoteCitation(noteId: note.id)
                        }
                        : nil
                )
                .presentationDetents([.medium, .large])
            }
            .sheet(isPresented: $isPresentingHistory, onDismiss: {
                historyStore.reset()
            }) {
                DocumentHistoryView(
                    history: historyStore,
                    store: store,
                    onClose: { isPresentingHistory = false }
                )
                .presentationDetents([.medium, .large])
                .task(id: store.documentId) {
                    guard let id = store.documentId else { return }
                    await historyStore.open(documentId: id)
                }
            }
            .fullScreenCover(isPresented: codexPresentedBinding) {
                DocumentCodexPanel(
                    store: store,
                    onClose: { store.closeCodexPanel() }
                )
            }
    }

    private var codexPresentedBinding: Binding<Bool> {
        Binding(
            get: { store.isCodexPanelPresented },
            set: { presented in
                if presented {
                    store.openCodexPanel()
                } else {
                    store.closeCodexPanel()
                }
            }
        )
    }

    /// Bridges `activeNoteId` to a sheet(item:) binding.
    private var activeNoteBinding: Binding<ResolvedDocumentNote?> {
        Binding(
            get: { store.activeNote },
            set: { newValue in
                if newValue == nil {
                    store.closeNotePanel()
                } else if let id = newValue?.id {
                    store.openNotePanel(noteId: id)
                }
            }
        )
    }

    @ViewBuilder
    private func lockBanner(locked: DocumentLockHeld, colors: AppTheme.Palette) -> some View {
        HStack(alignment: .top, spacing: 12) {
            AppIcon(name: .lock, size: 16)
                .foregroundStyle(colors.accentText)
            VStack(alignment: .leading, spacing: 4) {
                Text("Read-only — locked by another user")
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(colors.textPrimary)
                Text("Holder: \(locked.lockedBy.prefix(8))… · expires \(locked.lockExpiresAt)")
                    .font(.caption)
                    .foregroundStyle(colors.textMuted)
            }
            Spacer(minLength: 0)
            Button("Retry") {
                Task { await store.retryAcquireLock() }
            }
            .font(.subheadline.weight(.semibold))
            .tint(colors.accent)
            Button("Take control") {
                isPresentingTakeControlConfirm = true
            }
            .font(.subheadline.weight(.semibold))
            .tint(colors.accent)
        }
        .padding(12)
        .background(colors.accentSoft)
    }

    @ViewBuilder
    private func editorBody(colors: AppTheme.Palette) -> some View {
        DualModeDocumentEditor(
            controller: editorController,
            findController: findController,
            textColor: colors.textPrimaryUIColor,
            backgroundColor: colors.surfaceUIColor,
            accentColor: colors.accentUIColor,
            typography: DocumentTypography.resolve(store.typography),
            pageLayout: store.pageLayout,
            isReadOnly: store.isReadOnly,
            documentId: store.documentId,
            documentType: store.documentType,
            editorAddons: store.editorAddons,
            scrollToLine: store.scrollToLine,
            scrollRequestId: store.scrollRequestId,
            onSourceScrollConsumed: {
                // Scroll request consumed by DualMode (current mode only).
            },
            onInsertNote: {
                store.createNote()
            },
            onNoteLinkTap: { noteId in
                store.openNotePanel(noteId: noteId)
            },
            navigationChrome: {
                // Bind mode on the host (`@Bindable`), not via `$editorController.mode` here —
                // otherwise DocumentEditorView observes `mode` and rebuilds the whole editor
                // tree on every Visual/Source switch (full highlight + SwiftUI churn).
                EditorNavigationChromeHost(
                    store: store,
                    controller: editorController,
                    colors: colors,
                    onToggleOutline: onToggleOutline,
                    onFind: {
                        findController.openFind(showReplace: false)
                    },
                    onHistory: {
                        editorController.flushDebouncedStorePropagation()
                        isPresentingHistory = true
                    },
                    onCodex: {
                        store.openCodexPanel()
                    },
                    onSync: {
                        editorController.flushDebouncedStorePropagation()
                        Task { await store.save() }
                    }
                )
            }
        )
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }

    private func syncExternalContent(_ newValue: String) {
        // External updates (reload / conflict resolve) — don't echo editor typing.
        // Autosave note-label normalize must not assign `store.content` while focused, or
        // this path would bindMarkdown and reapply into the live UITextView.
        let live = editorController.getMarkdown()
        guard newValue != live else { return }
        // Debounced setContent can land while UITextView is already ahead.
        // bindMarkdown would bump externalMarkdownEpoch and force a full rebind.
        if MarkdownTextEditorUpdatePass.isAnyTextViewFirstResponder() {
            return
        }
        editorController.bindMarkdown(newValue)
    }

    private func resetEditorForDocument() {
        editorController.mode = .visual
        editorController.bindMarkdown(store.content)
    }

    private func wireEditorController() {
        store.editorApi = editorController
        store.liveContentForPersist = { [editorController] in
            editorController.getMarkdown()
        }
        store.isLiveEditorFocused = {
            MarkdownTextEditorUpdatePass.isAnyTextViewFirstResponder()
        }
        editorController.onEditorActivity = { [store] in
            store.markDirtyAndScheduleAutosave()
        }
        editorController.onMarkdownChange = { [store, editorController] markdown in
            store.setContent(markdown, editorMode: editorController.mode)
        }
        editorController.onEditingEnded = { [store, editorController] in
            editorController.flushDebouncedStorePropagation()
            store.flushPendingDocumentListUpdate()
        }
        editorController.onRequestLinkPrompt = {
            linkLabelDraft = "link"
            linkURLDraft = "https://"
            isPresentingLinkPrompt = true
        }
        editorController.onRequestChapterPrompt = {
            chapterTitleDraft = ""
            isPresentingChapterPrompt = true
        }
        editorController.onRequestChapterRenamePrompt = { line, currentTitle in
            chapterEditLine = line
            chapterEditTitleDraft = currentTitle
            isPresentingChapterEditPrompt = true
        }
    }
}

/// Nav chrome — observes `saveStatus` / `mode` without invalidating `DocumentEditorView`'s editor tree.
private struct EditorNavigationChromeHost: View {
    @Bindable var store: EditorStore
    @Bindable var controller: DocumentEditorController
    @Bindable private var syncEngine = DocumentSyncEngine.shared
    var colors: AppTheme.Palette
    var onToggleOutline: () -> Void
    var onFind: () -> Void
    var onHistory: () -> Void
    var onCodex: () -> Void
    var onSync: () -> Void

    var body: some View {
        let documentId = store.documentId
        EditorNavigationChrome(
            mode: $controller.mode,
            colors: colors,
            isModeSwitchEnabled: !store.isReadOnly,
            isHistoryEnabled: !store.isLoading && documentId != nil,
            isSyncEnabled: !store.isLoading
                && documentId != nil
                && !store.isReadOnly,
            isCodexEnabled: !store.isLoading
                && documentId != nil
                && store.canHaveCodex,
            saveStatus: store.saveStatus,
            hasUnsavedChanges: store.hasUnsavedChanges,
            isAwaitingCloudSync: store.isAwaitingCloudSync,
            isUploading: documentId.map { syncEngine.isUploading(documentId: $0) } ?? false,
            onToggleOutline: onToggleOutline,
            onFind: onFind,
            onHistory: onHistory,
            onCodex: onCodex,
            onSync: onSync
        )
    }
}
