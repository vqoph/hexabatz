import Foundation
import Observation

/// Document editor: local-first; acquires an edit lease while open.
@Observable
@MainActor
final class EditorStore {
    var documentId: String?
    var document: Document?
    var content: String = ""
    /// Sidecar notes for the open document.
    var notes: [DocumentNote] = []
    /// Note currently shown in `DocumentNotePanel` (nil = closed).
    var activeNoteId: String?
    /// Narrative Codex for the open document (publication only).
    var codex: CodexFile = .empty {
        didSet { refreshCodexViews() }
    }
    var lastSavedCodex: CodexFile = .empty
    /// Cached ordered / partitioned ids — recomputed when `codex` changes.
    /// (Written from `EditorStore+Codex`; keep internal, not `private(set)`.)
    var codexViews: CodexViews = .empty
    /// Cards by id for hydrating the cached id lists (last card wins on duplicate ids).
    var codexCardsById: [String: CodexCard] = [:]
    /// Debounced search match ids (`nil` = empty query → all ids match).
    var codexSearchMatchIds: Set<String>?
    var codexSearchQuery: String = ""
    /// Full-screen Codex panel visibility.
    var isCodexPanelPresented = false
    /// Card open in the Codex editor (nil = waterfall list).
    var activeCodexCardId: String?
    var codexSaveStatus: SaveStatus = .idle
    var title: String = ""
    var revision: Int = 1
    var saveStatus: SaveStatus = .idle
    /// True after a successful local persist until a cloud PUT clears the document dirty flag.
    var isAwaitingCloudSync = false
    var isLoading = false
    var loadError: String?
    /// Legacy toast; prefer `DocumentSyncEngine.activeConflict` for chooser.
    var conflictMessage: String?
    var scrollToLine: Int?
    var scrollRequestId: Int = 0
    /// Parsed outline for the sidebar. Updated only while `isOutlineActive`.
    private(set) var outline: DocumentOutline = .empty
    /// Resolved cited footnotes. Updated only while `isResolvedNotesActive`.
    private(set) var resolvedNotes: ResolvedNotesResult = .empty

    /// True when we successfully hold the server edit lease.
    var holdsLock = false
    /// Set when another user holds an unexpired lease (editor is read-only).
    var lockedByOther: DocumentLockHeld?
    /// Current user id used to interpret lock ownership.
    var currentUserId: String?

    var lastSavedContent: String = ""
    var lastSavedNotes: [DocumentNote] = []
    private(set) var author: String?
    private(set) var language: String = "en"
    private(set) var documentType: String = "publication"
    private(set) var typography: String = DocumentTypography.default.rawValue
    private(set) var pageLayout: DocumentPageLayout = .default
    private(set) var editorAddons: DocumentEditorAddons = .default
    @ObservationIgnored
    var autosaveTask: Task<Void, Never>?
    @ObservationIgnored
    var codexAutosaveTask: Task<Void, Never>?
    @ObservationIgnored
    var codexSearchTask: Task<Void, Never>?
    /// Suppresses autosave re-scheduling while `persistIfNeeded` flushes debounced editor text.
    @ObservationIgnored
    var isFlushingForPersist = false
    @ObservationIgnored
    var renewTask: Task<Void, Never>?
    /// Document SSE subscription for lock/revision hints while the editor is open.
    @ObservationIgnored
    var eventsTask: Task<Void, Never>?
    @ObservationIgnored
    var saveGeneration = 0
    private var outlineCache = IncrementalOutlineCache()
    private var isOutlineActive = false
    private var isResolvedNotesActive = false
    @ObservationIgnored
    var resolvedNotesRefreshTask: Task<Void, Never>?
    /// Document list metadata deferred while the live editor is focused (avoid RootView re-render).
    @ObservationIgnored
    var pendingDocumentListUpdate: Document?

    /// Body dirty bit for toolbar chrome — avoids `CanonicalMarkdown.normalize` on every
    /// `saveStatus` flip while typing (main-thread hitch next to caret reformatting).
    var hasPendingBodyEdits = false
    
    let files = LocalDocumentFileStore.shared
    let db = LocalDocumentDatabase.shared
    let sync = DocumentSyncEngine.shared

    /// Renew interval — well under the ~90s server TTL.
    var lockRenewIntervalNanoseconds: UInt64 = 30_000_000_000
    /// Backoff between SSE reconnect attempts.
    var eventsReconnectDelayNanoseconds: UInt64 = 2_000_000_000

    @ObservationIgnored
    var onDocumentSaved: ((Document) -> Void)?
    /// Supplies live editor text when store `content` may lag (typing debounce).
    @ObservationIgnored
    var liveContentForPersist: (() -> String)?
    /// True while the live document `UITextView` is first responder. Persist skips focused rebinds.
    @ObservationIgnored
    var isLiveEditorFocused: (() -> Bool)?
    /// Live editor API for note-link insertion at the caret (registered by `DocumentEditorView`).
    @ObservationIgnored
    weak var editorApi: DocumentEditorApi?
    var autosaveDelayNanoseconds: UInt64 = 1_000_000_000
    /// Codex autosave (~500ms, matches web).
    var codexAutosaveDelayNanoseconds: UInt64 = 500_000_000
    /// Debounce for Codex search query → match ids (same ballpark as find/notes).
    var codexSearchDebounceNanoseconds: UInt64 = 250_000_000
    /// Debounce for resolved-notes refresh after typing (matches find mounted debounce).
    var resolvedNotesDebounceNanoseconds: UInt64 = 250_000_000

    var isReadOnly: Bool { lockedByOther != nil }

    /// True when live body or notes differ from the last successful persist.
    var hasUnsavedChanges: Bool {
        hasPendingBodyEdits || notes != lastSavedNotes || hasUnsavedCodexChanges
    }

    /// Markdown used for note resolve / renumber (prefers live editor text).
    var notesMarkdownSource: String {
        editorApi?.getMarkdown() ?? liveContentForPersist?() ?? content
    }

    var activeNote: ResolvedDocumentNote? {
        guard let activeNoteId else { return nil }
        return DocumentNotes.findResolvedNote(in: resolvedNotes, noteId: activeNoteId)
    }

    init() {}

    /// Enables or disables outline tracking (sidebar open/closed).
    func setOutlineActive(_ active: Bool) {
        guard active != isOutlineActive else { return }
        isOutlineActive = active
        if active {
            refreshOutline(full: true)
        }
    }

    /// Enables or disables resolved-notes caching (sidebar open / note panel active).
    func setResolvedNotesActive(_ active: Bool) {
        guard active != isResolvedNotesActive else { return }
        isResolvedNotesActive = active
        cancelResolvedNotesRefresh()
        if active {
            refreshResolvedNotes()
        }
    }

    /// Loads from local files first; then tries to acquire the edit lease when online.
    func loadDocument(id: String) async {
        await releaseLockIfHeld()
        stopEventsSubscription()
        autosaveTask?.cancel()
        autosaveTask = nil
        saveGeneration += 1

        documentId = id
        isLoading = true
        loadError = nil
        conflictMessage = nil
        lockedByOther = nil
        holdsLock = false
        saveStatus = .idle
        isAwaitingCloudSync = false
        hasPendingBodyEdits = false
        scrollToLine = nil
        activeNoteId = nil
        isCodexPanelPresented = false
        activeCodexCardId = nil
        codex = .empty
        lastSavedCodex = .empty
        codexSaveStatus = .idle
        cancelCodexAutosave()
        resetCodexSearch()
        resetOutline()
        resetResolvedNotes()

        defer { isLoading = false }

        do {
            try await db.open()
            if let record = try await db.getRegistry(id: id),
               await files.exists(id: id) {
                let body = try await files.readContent(id: id)
                let localNotes = try await files.readNotes(id: id)
                let meta = try await files.readMeta(id: id)
                applyLocal(record: record, body: body, notes: localNotes, meta: meta)
                isAwaitingCloudSync = record.dirty
                await loadCodexForOpenDocument()

                if !record.dirty, NetworkReachability.shared.isSatisfied {
                    Task { await self.refreshFromServerIfClean(id: id) }
                }
                await acquireOrMarkLocked(documentId: id)
                startEventsSubscription(documentId: id)
                return
            }

            let loaded = try await DocumentsAPI.get(id: id)
            try await sync.cacheFromServer(loaded)
            applyLoaded(loaded)
            await loadCodexForOpenDocument()
            await acquireOrMarkLocked(documentId: id)
            startEventsSubscription(documentId: id)
        } catch {
            if await files.exists(id: id),
               let record = try? await db.getRegistry(id: id) {
                let body = (try? await files.readContent(id: id)) ?? ""
                let localNotes = (try? await files.readNotes(id: id)) ?? []
                let meta = try? await files.readMeta(id: id)
                applyLocal(record: record, body: body, notes: localNotes, meta: meta)
                isAwaitingCloudSync = record.dirty
                await loadCodexForOpenDocument()
                return
            }
            loadError = (error as? LocalizedError)?.errorDescription ?? error.localizedDescription
            document = nil
            content = ""
            notes = []
            lastSavedContent = ""
            lastSavedNotes = []
            hasPendingBodyEdits = false
            codex = .empty
            lastSavedCodex = .empty
            title = ""
        }
    }

    func reloadFromServer() async {
        guard let documentId else { return }
        do {
            let loaded = try await DocumentsAPI.get(id: documentId)
            try await sync.cacheFromServer(loaded)
            applyLoaded(loaded)
            await loadCodexForOpenDocument()
            conflictMessage = nil
            isAwaitingCloudSync = false
            applySaveStatus(.idle)
            await acquireOrMarkLocked(documentId: documentId)
        } catch {
            loadError = (error as? LocalizedError)?.errorDescription ?? error.localizedDescription
        }
    }


    func applyResolvedLocalBody(_ body: String, revision: Int) {
        autosaveTask?.cancel()
        autosaveTask = nil
        saveGeneration += 1
        content = body
        lastSavedContent = CanonicalMarkdown.normalize(body)
        hasPendingBodyEdits = false
        self.revision = revision
        conflictMessage = nil
        isAwaitingCloudSync = true
        applySaveStatus(.saved)
        refreshOutline(full: true)
        refreshResolvedNotesNow()
    }

    /// Apply keep-server result: replace editor contents with the server document.
    func applyResolvedServerDocument(_ loaded: Document) {
        autosaveTask?.cancel()
        autosaveTask = nil
        saveGeneration += 1
        applyLoaded(loaded)
        lastSavedContent = CanonicalMarkdown.normalize(content)
        hasPendingBodyEdits = false
        conflictMessage = nil
        isAwaitingCloudSync = false
        applySaveStatus(.idle)
        refreshOutline(full: true)
        refreshResolvedNotesNow()
        // Push into UITextView directly. `onChange(store.content)` skips bind while any
        // UITextView is first responder; inbound SSE/pull must still bump the external
        // epoch so UpdatePass replaces the buffer (server wins for non-dirty holders).
        (editorApi as? DocumentEditorController)?.bindMarkdown(content)
    }

    /// Cancel autosave and flush live editor text so a stale PUT cannot overwrite a restore.
    func prepareForHistoryRestore() {
        autosaveTask?.cancel()
        autosaveTask = nil
        editorApi?.flushPendingEdits()
        if let live = liveContentForPersist?() {
            content = live
        }
        saveGeneration += 1
    }

    /// Restore a checkpoint via the API, then reload editor body/notes/revision like keep-server.
    @discardableResult
    func restoreHistoryRevision(_ revision: Int) async throws -> Document {
        guard let documentId else {
            throw EditorHistoryError.noDocumentOpen
        }
        guard !isReadOnly else {
            throw EditorHistoryError.readOnly
        }

        prepareForHistoryRestore()

        // Skip drain for this id while restore + cache run (same window as conflict resolve).
        sync.resolvingDocumentIds.insert(documentId)
        defer {
            sync.resolvingDocumentIds.remove(documentId)
            sync.requestDrain()
        }

        // Drop queued puts so an in-flight dirty upload cannot overwrite the restored body.
        try await db.removePuts(for: documentId)
        await sync.refreshPendingCount()

        let restored = try await DocumentsAPI.restoreRevision(
            id: documentId,
            revision: revision,
            ifMatch: self.revision
        )
        try await sync.cacheFromServer(restored)
        // Restore may include Codex; legacy envelopes omit it (leave local head alone).
        // Always clear dirty so a pre-restore Codex put cannot re-upload after restore.
        try await sync.applyRestoredCodex(documentId: documentId, codex: restored.codex)

        // A racing persist may have enqueued again after the first clear — drop it before drain.
        try await db.removePuts(for: documentId)
        await sync.refreshPendingCount()

        applyResolvedServerDocument(restored)
        await loadCodexForOpenDocument()
        onDocumentSaved?(restored)
        sync.onRegistryChanged?()
        return restored
    }

    private enum EditorHistoryError: LocalizedError {
        case noDocumentOpen
        case readOnly

        var errorDescription: String? {
            switch self {
            case .noDocumentOpen: "No document open"
            case .readOnly: "Document is read-only"
            }
        }
    }

    func applySyncedDocument(_ synced: Document) {
        guard documentId == synced.id else { return }
        revision = synced.revision
        // Cloud PUT landed — drop floppy awaiting only when the registry is clean again.
        // A newer local persist during upload may have re-dirtied the row.
        Task { @MainActor [weak self] in
            guard let self, self.documentId == synced.id else { return }
            let stillDirty = (try? await self.db.getRegistry(id: synced.id))?.dirty == true
            if !stillDirty {
                self.isAwaitingCloudSync = false
                if case .saved = self.saveStatus {
                    self.applySaveStatus(.idle)
                }
                if case .saved = self.codexSaveStatus {
                    self.codexSaveStatus = .idle
                }
            }
        }
        if isLiveEditorFocused?() == true {
            pendingDocumentListUpdate = synced
            return
        }
        if title != synced.title { title = synced.title }
        if author != synced.author { author = synced.author }
        if language != synced.language { language = synced.language }
        if documentType != synced.documentType { documentType = synced.documentType }
        if typography != synced.typography { typography = synced.typography }
        if pageLayout != synced.pageLayout { pageLayout = synced.pageLayout }
        if editorAddons != synced.editorAddons { editorAddons = synced.editorAddons }
        if let syncedNotes = synced.notes, syncedNotes != notes {
            notes = syncedNotes
            lastSavedNotes = syncedNotes
            refreshResolvedNotesNow()
        }
        document = synced
        onDocumentSaved?(synced)
    }

    /// Updates document metadata after a successful PATCH (title / author / language / documentType / typography / pageLayout / editorAddons).
    func applyMetadata(
        title: String,
        author: String?,
        language: String,
        documentType: String,
        typography: String,
        pageLayout: DocumentPageLayout,
        editorAddons: DocumentEditorAddons
    ) {
        self.title = title
        self.author = author
        self.language = language
        self.documentType = documentType
        self.typography = typography
        self.pageLayout = pageLayout
        self.editorAddons = editorAddons
        guard var doc = document else { return }
        doc.title = title
        doc.author = author
        doc.language = language
        doc.documentType = documentType
        doc.typography = typography
        doc.pageLayout = pageLayout
        doc.editorAddons = editorAddons
        document = doc
    }

    func setContent(_ newValue: String, editorMode: EditorMode? = nil) {
        guard documentId != nil else { return }
        guard !isReadOnly else { return }
        guard content != newValue else { return }
        if EditWindowPersistPolicy.shouldRejectAssembledBodyShrink(
            previousFull: content,
            nextFull: newValue
        ) {
            EditorPerformanceLog.info(
                "setContent rejected shrink prev=\(content.count) next=\(newValue.count)"
            )
            return
        }
        EditorPerformanceLog.measureSync(
            "setContent",
            logLabel: "setContent",
            charCount: newValue.count,
            extra: editorMode.map { "mode=\($0.rawValue)" }
        ) {
            content = newValue
            markDirtyAndScheduleAutosave()
            refreshOutline(full: false)
            scheduleResolvedNotesRefresh()
        }
    }


    func appendText(_ text: String) {
        setContent(content + text)
    }

    func requestScroll(toLine line: Int) {
        guard line >= 1 else { return }
        scrollToLine = line
        scrollRequestId += 1
    }

    func save() async {
        guard !isReadOnly else { return }
        autosaveTask?.cancel()
        autosaveTask = nil
        await persistIfNeeded(checkpointMode: .manual)
        await saveCodex()
    }

    /// Persist, release lock, clear state (leaving the document).
    func reset() async {
        autosaveTask?.cancel()
        autosaveTask = nil
        cancelCodexAutosave()
        stopEventsSubscription()
        await releaseLockIfHeld()
        saveGeneration += 1
        pendingDocumentListUpdate = nil
        documentId = nil
        document = nil
        content = ""
        notes = []
        lastSavedContent = ""
        lastSavedNotes = []
        activeNoteId = nil
        codex = .empty
        lastSavedCodex = .empty
        isCodexPanelPresented = false
        activeCodexCardId = nil
        codexSaveStatus = .idle
        title = ""
        revision = 1
        author = nil
        language = "en"
        documentType = "publication"
        typography = DocumentTypography.default.rawValue
        pageLayout = .default
        editorAddons = .default
        saveStatus = .idle
        isAwaitingCloudSync = false
        hasPendingBodyEdits = false
        isLoading = false
        loadError = nil
        conflictMessage = nil
        lockedByOther = nil
        holdsLock = false
        scrollToLine = nil
        onDocumentSaved = nil
        liveContentForPersist = nil
        isLiveEditorFocused = nil
        editorApi = nil
        resetCodexSearch()
        resetOutline()
        resetResolvedNotes()
    }

    // MARK: - Outline

    private func refreshOutline(full: Bool) {
        guard isOutlineActive else { return }
        if full {
            outlineCache.sync(full: content)
        } else {
            outlineCache.update(from: content)
        }
        outline = outlineCache.outline
    }

    private func resetOutline() {
        isOutlineActive = false
        outlineCache = IncrementalOutlineCache()
        outline = .empty
    }

    // MARK: - Resolved notes

    func refreshResolvedNotes() {
        guard isResolvedNotesActive else { return }
        resolvedNotes = DocumentNotes.resolveDocumentNotes(
            markdown: notesMarkdownSource,
            notes: notes
        )
    }

    /// Immediate refresh after notes create/delete/renumber (skips typing debounce).
    func refreshResolvedNotesNow() {
        cancelResolvedNotesRefresh()
        refreshResolvedNotes()
    }

    func scheduleResolvedNotesRefresh() {
        guard isResolvedNotesActive else { return }
        cancelResolvedNotesRefresh()
        let delay = resolvedNotesDebounceNanoseconds
        resolvedNotesRefreshTask = Task { @MainActor [weak self] in
            try? await Task.sleep(nanoseconds: delay)
            guard !Task.isCancelled else { return }
            self?.refreshResolvedNotes()
        }
    }

    private func cancelResolvedNotesRefresh() {
        resolvedNotesRefreshTask?.cancel()
        resolvedNotesRefreshTask = nil
    }

    private func resetResolvedNotes() {
        cancelResolvedNotesRefresh()
        isResolvedNotesActive = false
        resolvedNotes = .empty
    }

    // MARK: - Private

    private func applyLoaded(_ loaded: Document) {
        document = loaded
        title = loaded.title
        revision = loaded.revision
        author = loaded.author
        language = loaded.language
        documentType = loaded.documentType
        typography = loaded.typography
        pageLayout = loaded.pageLayout
        editorAddons = loaded.editorAddons
        let text = loaded.body ?? ""
        content = text
        lastSavedContent = text
        hasPendingBodyEdits = false
        let loadedNotes = loaded.notes ?? []
        notes = loadedNotes
        lastSavedNotes = loadedNotes
        refreshOutline(full: true)
        refreshResolvedNotesNow()
    }

    private func applyLocal(
        record: LocalDocumentRecord,
        body: String,
        notes localNotes: [DocumentNote],
        meta: LocalDocumentMeta?
    ) {
        title = meta?.title ?? record.title
        revision = meta?.revision ?? record.revision
        author = meta?.author ?? record.author
        language = meta?.language ?? record.language
        documentType = meta?.documentType ?? record.documentType
        typography = meta?.typography ?? record.typography
        pageLayout = meta?.pageLayout.map(DocumentPageLayout.resolve)
            ?? record.pageLayout
        editorAddons = DocumentEditorAddons.resolve(meta?.editorAddons ?? record.editorAddons)
        content = body
        lastSavedContent = body
        // Local file body is already persisted; cloud dirty uses `isAwaitingCloudSync`.
        hasPendingBodyEdits = false
        notes = localNotes
        lastSavedNotes = localNotes
        var doc = record.asDocument(body: body)
        doc.title = title
        doc.author = author
        doc.language = language
        doc.documentType = documentType
        doc.typography = typography
        doc.pageLayout = pageLayout
        doc.editorAddons = editorAddons
        doc.notes = localNotes
        doc.revision = revision
        document = doc
        refreshOutline(full: true)
        refreshResolvedNotesNow()
    }

    private func refreshFromServerIfClean(id: String) async {
        guard let record = try? await db.getRegistry(id: id), !record.dirty else { return }
        guard documentId == id else { return }
        do {
            let loaded = try await DocumentsAPI.get(id: id)
            try await sync.cacheFromServer(loaded)
            // Compare canonical forms: in-memory `content` may differ from last save only by normalize.
            guard documentId == id,
                  CanonicalMarkdown.normalize(content) == lastSavedContent
            else { return }
            // Don't overwrite live typing when the editor is focused.
            if isLiveEditorFocused?() == true { return }
            applyLoaded(loaded)
        } catch {
            // Stay on local copy when refresh fails.
        }
    }
}
