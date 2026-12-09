import SwiftUI

/// Authenticated home: document library + new document sheet.
/// Selecting a document sets `DocumentStore.selectedDocument`; `RootView` opens the editor shell.
struct DocumentsView: View {
    @Bindable var documentStore: DocumentStore
    var onOpenSettings: (() -> Void)?

    @Environment(AuthStore.self) private var auth
    @Environment(\.colorScheme) private var colorScheme

    @State private var isSlideoutPresented = false
    @State private var searchText = ""
    @State private var viewMode: LibraryViewMode = .grid
    @State private var sort: LibrarySort = .lastModified
    @State private var typeFilter: LibraryTypeFilter = .all
    @State private var googleLinkByDocumentId: [String: GoogleDocsStore.LinkedGoogleDoc] = [:]
    @State private var syncingDocumentId: String?
    @State private var syncFeedbackMessage: String?
    @State private var syncErrorMessage: String?

    private var colors: AppTheme.Palette {
        AppTheme.palette(for: colorScheme)
    }

    private var filteredDocuments: [Document] {
        var documents = documentStore.documents

        if typeFilter != .all {
            documents = documents.filter { $0.documentType == typeFilter.rawValue }
        }

        let query = searchText.trimmingCharacters(in: .whitespacesAndNewlines)
        if !query.isEmpty {
            documents = documents.filter { document in
                document.title.localizedCaseInsensitiveContains(query)
                    || (document.author?.localizedCaseInsensitiveContains(query) ?? false)
                    || (document.bodyExcerpt?.localizedCaseInsensitiveContains(query) ?? false)
            }
        }

        return documents.sorted(by: sortComparator)
    }

    private var sortComparator: (Document, Document) -> Bool {
        switch sort {
        case .lastModified:
            { $0.updatedAt > $1.updatedAt }
        case .title:
            {
                $0.title.localizedCaseInsensitiveCompare($1.title) == .orderedAscending
            }
        case .dateCreated:
            { $0.createdAt > $1.createdAt }
        case .lastOpened:
            {
                let a = $0.lastOpen ?? .distantPast
                let b = $1.lastOpen ?? .distantPast
                return a > b
            }
        }
    }

    var body: some View {
        SlideoutContainer(isPresented: $isSlideoutPresented) {
            DocumentsLibrarySidebar(
                sort: $sort,
                typeFilter: $typeFilter,
                onOpenSettings: onOpenSettings.map { openSettings in
                    {
                        isSlideoutPresented = false
                        openSettings()
                    }
                }
            )
        } content: {
            NavigationStack {
                ZStack(alignment: .bottomTrailing) {
                    VStack(spacing: 0) {
                        searchBar
                        controlsBar
                        libraryContent
                    }

                    fabButton
                        .padding(.trailing, Spacing.lg)
                        .padding(.bottom, Spacing.lg)
                }
                .background(colors.background.ignoresSafeArea())
                .toolbar(.hidden, for: .navigationBar)
                .sheet(isPresented: $documentStore.isPresentingNewDocument) {
                    NewDocumentView(documentStore: documentStore)
                }
                .task {
                    await documentStore.loadDocuments()
                    await refreshGoogleLinks()
                }
                .alert(
                    "Error",
                    isPresented: Binding(
                        get: { documentStore.lastError != nil || syncErrorMessage != nil },
                        set: { if !$0 {
                            documentStore.lastError = nil
                            syncErrorMessage = nil
                        } }
                    )
                ) {
                    Button("OK", role: .cancel) {
                        documentStore.lastError = nil
                        syncErrorMessage = nil
                    }
                } message: {
                    Text(syncErrorMessage ?? documentStore.lastError ?? "")
                }
                .alert(
                    "Sync complete",
                    isPresented: Binding(
                        get: { syncFeedbackMessage != nil },
                        set: { if !$0 { syncFeedbackMessage = nil } }
                    )
                ) {
                    Button("OK", role: .cancel) {
                        syncFeedbackMessage = nil
                    }
                } message: {
                    Text(syncFeedbackMessage ?? "")
                }
            }
        }
    }

    // MARK: - Search bar

    private var searchBar: some View {
        HStack(spacing: Spacing.sm) {
            Button {
                withAnimation(.easeInOut(duration: 0.22)) {
                    isSlideoutPresented.toggle()
                }
            } label: {
                AppIcon(name: .menu, size: 18)
                    .foregroundStyle(colors.textSecondary)
                    .frame(width: 36, height: 36)
            }
            .accessibilityLabel("Toggle library menu")

            HStack(spacing: Spacing.sm) {
                AppIcon(name: .search, size: 16)
                    .foregroundStyle(colors.textMuted)
                TextField("Search documents", text: $searchText)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
                    .foregroundStyle(colors.textPrimary)
            }
            .padding(.horizontal, Spacing.md)
            .padding(.vertical, Spacing.sm)
            .background(colors.surface)
            .clipShape(RoundedRectangle(cornerRadius: Radius.pill, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: Radius.pill, style: .continuous)
                    .stroke(colors.border, lineWidth: 1)
            )

            Button {
                onOpenSettings?()
            } label: {
                Text(userInitials)
                    .font(.caption.weight(.bold))
                    .foregroundStyle(.white)
                    .frame(width: 36, height: 36)
                    .background(colors.accent)
                    .clipShape(Circle())
            }
            .accessibilityLabel("Settings")
            .disabled(onOpenSettings == nil)
        }
        .padding(.horizontal, Spacing.lg)
        .padding(.vertical, Spacing.sm)
        .background(colors.background)
    }

    private var userInitials: String {
        let user = auth.currentUser
        if let name = user?.name?.trimmingCharacters(in: .whitespacesAndNewlines), !name.isEmpty {
            let parts = name.split(separator: " ").prefix(2)
            let initials = parts.compactMap { $0.first.map(String.init) }.joined()
            if !initials.isEmpty { return initials.uppercased() }
        }
        if let email = user?.email, let first = email.first {
            return String(first).uppercased()
        }
        return "?"
    }

    // MARK: - Controls

    private var controlsBar: some View {
        HStack {
            Text(sort.displayName)
                .font(.subheadline.weight(.medium))
                .foregroundStyle(colors.textSecondary)

            Spacer()

            viewModeToggle
        }
        .padding(.horizontal, Spacing.lg)
        .padding(.vertical, Spacing.sm)
        .background(colors.background)
    }

    /// Custom segmented control — Lucide Shape views do not render inside
    /// `Picker(.segmented)` / `UISegmentedControl` (unlike SF Symbols).
    private var viewModeToggle: some View {
        HStack(spacing: 2) {
            viewModeChip(.grid, icon: .layoutGrid, label: "Grid")
            viewModeChip(.list, icon: .list, label: "List")
        }
        .padding(2)
        .background(colors.border.opacity(0.45))
        .clipShape(RoundedRectangle(cornerRadius: Radius.sm + 2, style: .continuous))
        .accessibilityElement(children: .contain)
        .accessibilityLabel("View mode")
    }

    private func viewModeChip(
        _ mode: LibraryViewMode,
        icon: AppIconName,
        label: String
    ) -> some View {
        let selected = viewMode == mode
        return Button {
            viewMode = mode
        } label: {
            AppIcon(name: icon, size: 16)
                .foregroundStyle(selected ? colors.textPrimary : colors.textMuted)
                .frame(width: 36, height: 28)
                .background {
                    if selected {
                        RoundedRectangle(cornerRadius: Radius.sm, style: .continuous)
                            .fill(colors.surface)
                    }
                }
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(label)
        .accessibilityAddTraits(selected ? .isSelected : [])
    }

    // MARK: - Content

    @ViewBuilder
    private var libraryContent: some View {
        if documentStore.isLoading && documentStore.documents.isEmpty {
            ProgressView("Loading documents…")
                .frame(maxWidth: .infinity, maxHeight: .infinity)
        } else if documentStore.documents.isEmpty {
            emptyState
        } else if filteredDocuments.isEmpty {
            noSearchResults
        } else if viewMode == .grid {
            documentGrid
        } else {
            documentList
        }
    }

    private var emptyState: some View {
        ScrollView {
            VStack(spacing: Spacing.lg) {
                AppIcon(name: .filePlus, size: 44)
                    .foregroundStyle(colors.iconMuted)
                Text("No documents yet")
                    .font(.title3.weight(.semibold))
                    .foregroundStyle(colors.textPrimary)
                Text("Create a document to start writing.")
                    .font(.subheadline)
                    .foregroundStyle(colors.textSecondary)
                    .multilineTextAlignment(.center)
                    .padding(.horizontal, Spacing.xl)

                MTButton(
                    title: "New document",
                    style: .primary,
                    colors: colors
                ) {
                    documentStore.isPresentingNewDocument = true
                }
                .padding(.horizontal, Spacing.xl)
            }
            .frame(maxWidth: .infinity)
            .padding(Spacing.lg)
            .padding(.top, 80)
        }
        .refreshable {
            await documentStore.loadDocuments()
        }
    }

    private var noSearchResults: some View {
        ScrollView {
            VStack(spacing: Spacing.md) {
                AppIcon(name: .search, size: 36)
                    .foregroundStyle(colors.iconMuted)
                Text("No matching documents")
                    .font(.headline)
                    .foregroundStyle(colors.textPrimary)
                Text(
                    searchText.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
                        ? "Try a different type filter."
                        : "Try a different search."
                )
                    .font(.subheadline)
                    .foregroundStyle(colors.textSecondary)
            }
            .frame(maxWidth: .infinity)
            .padding(Spacing.lg)
            .padding(.top, 80)
        }
        .refreshable {
            await documentStore.loadDocuments()
        }
    }

    private var documentGrid: some View {
        ScrollView {
            LazyVGrid(
                columns: [
                    GridItem(.flexible(), spacing: Spacing.lg),
                    GridItem(.flexible(), spacing: Spacing.lg),
                ],
                spacing: Spacing.xl
            ) {
                ForEach(filteredDocuments) { document in
                    DocumentCard(
                        document: document,
                        colors: colors,
                        layout: .grid,
                        isSyncingGoogle: syncingDocumentId == document.id,
                        onOpen: {
                            Task { await documentStore.openDocument(id: document.id) }
                        },
                        onSyncGoogle: syncAction(for: document),
                        onDuplicate: {
                            Task {
                                try? await documentStore.duplicateDocument(id: document.id)
                            }
                        },
                        onDelete: {
                            Task {
                                try? await documentStore.deleteDocument(id: document.id)
                            }
                        }
                    )
                    .frame(maxWidth: .infinity, alignment: .top)
                }
            }
            .padding(.horizontal, Spacing.lg)
            .padding(.top, Spacing.sm)
            .padding(.bottom, 80)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .refreshable {
            await documentStore.loadDocuments()
            await refreshGoogleLinks()
        }
    }

    private var documentList: some View {
        ScrollView {
            LazyVStack(spacing: Spacing.sm) {
                ForEach(filteredDocuments) { document in
                    DocumentCard(
                        document: document,
                        colors: colors,
                        layout: .list,
                        isSyncingGoogle: syncingDocumentId == document.id,
                        onOpen: {
                            Task { await documentStore.openDocument(id: document.id) }
                        },
                        onSyncGoogle: syncAction(for: document),
                        onDuplicate: {
                            Task {
                                try? await documentStore.duplicateDocument(id: document.id)
                            }
                        },
                        onDelete: {
                            Task {
                                try? await documentStore.deleteDocument(id: document.id)
                            }
                        }
                    )
                }
            }
            .padding(.horizontal, Spacing.lg)
            .padding(.top, Spacing.sm)
            .padding(.bottom, 80)
        }
        .refreshable {
            await documentStore.loadDocuments()
            await refreshGoogleLinks()
        }
    }

    // MARK: - Google sync

    private func syncAction(for document: Document) -> (() -> Void)? {
        guard let link = googleLinkByDocumentId[document.id] else {
            return nil
        }
        return {
            Task {
                await syncWithGoogle(
                    documentId: document.id,
                    googleFileId: link.googleFileId,
                    direction: link.direction
                )
            }
        }
    }

    private func refreshGoogleLinks() async {
        do {
            googleLinkByDocumentId = try await GoogleDocsStore.linkedDocsByDocumentId()
        } catch {
            googleLinkByDocumentId = [:]
        }
    }

    private func syncWithGoogle(
        documentId: String,
        googleFileId: String,
        direction: GoogleSyncDirection
    ) async {
        syncingDocumentId = documentId
        defer { syncingDocumentId = nil }
        do {
            let results = try await GoogleDocsStore.syncLinkedDocument(
                documentId: documentId,
                googleFileId: googleFileId,
                direction: direction
            )
            await documentStore.reloadFromLocalRegistry()
            await refreshGoogleLinks()
            if let title = results.first?.title {
                syncFeedbackMessage = "Synced “\(title)”."
            } else {
                syncFeedbackMessage = "Synced with Google."
            }
        } catch {
            syncErrorMessage = error.localizedDescription
        }
    }

    // MARK: - FAB

    private var fabButton: some View {
        Button {
            documentStore.isPresentingNewDocument = true
        } label: {
            AppIcon(name: .plus, size: 22)
                .foregroundStyle(.white)
                .frame(width: 56, height: 56)
                .background(colors.accent)
                .clipShape(Circle())
                .shadow(color: colors.accent.opacity(0.35), radius: 8, x: 0, y: 4)
        }
        .accessibilityLabel("New document")
    }
}

// MARK: - View mode

private enum LibraryViewMode {
    case grid
    case list
}

