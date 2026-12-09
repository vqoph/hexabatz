import SwiftUI

/// Single-screen Google Docs sync wizard: select docs, choose strategy, sync.
struct GoogleDocsWizardView: View {
    @State private var store = GoogleDocsStore()
    @Environment(\.colorScheme) private var colorScheme
    @Environment(\.dismiss) private var dismiss

    private var colors: AppTheme.Palette {
        AppTheme.palette(for: colorScheme)
    }

    var body: some View {
        NavigationStack {
            Group {
                if store.isLoadingStatus && store.status == nil {
                    ProgressView("Checking Google link…")
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                } else if store.isLinked {
                    GoogleDocsSelectView(store: store, colors: colors)
                } else {
                    connectContent
                }
            }
            .background(colors.background.ignoresSafeArea())
            .navigationTitle("Google Docs")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button("Done") { dismiss() }
                        .foregroundStyle(colors.accentText)
                }
            }
            .task {
                await store.refreshStatus()
                if store.isLinked {
                    await store.loadDocs()
                }
            }
            .alert(
                "Error",
                isPresented: Binding(
                    get: { store.lastError != nil },
                    set: { if !$0 { store.lastError = nil } }
                )
            ) {
                Button("OK", role: .cancel) {
                    store.lastError = nil
                }
            } message: {
                Text(store.lastError ?? "")
            }
            .alert(
                "Sync complete",
                isPresented: Binding(
                    get: { store.didSyncSuccessfully },
                    set: { if !$0 { store.didSyncSuccessfully = false } }
                )
            ) {
                Button("OK") {
                    store.didSyncSuccessfully = false
                    dismiss()
                }
            } message: {
                Text(syncSuccessMessage)
            }
        }
    }

    private var syncSuccessMessage: String {
        let count = store.syncResults.count
        if count == 1, let title = store.syncResults.first?.title {
            return "Synced “\(title)”."
        }
        return "Synced \(count) document\(count == 1 ? "" : "s")."
    }

    private var connectContent: some View {
        VStack(spacing: Spacing.xl) {
            Spacer()
            AppIcon(name: .filePlus, size: 48)
                .foregroundStyle(colors.iconMuted)
            VStack(spacing: Spacing.sm) {
                Text("Connect Google")
                    .font(.title3.weight(.semibold))
                    .foregroundStyle(colors.textPrimary)
                Text("Link Google Drive to import or export Docs on demand. Sign-in opens in the system browser.")
                    .font(.subheadline)
                    .foregroundStyle(colors.textSecondary)
                    .multilineTextAlignment(.center)
                    .padding(.horizontal, Spacing.xl)
            }
            MTButton(
                title: store.isLinking ? "Connecting…" : "Connect Google",
                style: .primary,
                isLoading: store.isLinking,
                colors: colors
            ) {
                Task { await store.linkGoogle() }
            }
            .padding(.horizontal, Spacing.xl)
            Spacer()
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}

// MARK: - Select docs + strategy

struct GoogleDocsSelectView: View {
    @Bindable var store: GoogleDocsStore
    var colors: AppTheme.Palette

    var body: some View {
        VStack(spacing: 0) {
            stickyHeader

            List {
                Section {
                    HStack {
                        VStack(alignment: .leading, spacing: Spacing.xs) {
                            Text("Linked")
                                .font(.subheadline.weight(.medium))
                                .foregroundStyle(colors.textPrimary)
                            if let email = store.status?.email {
                                Text(email)
                                    .font(.caption)
                                    .foregroundStyle(colors.textSecondary)
                            }
                        }
                        Spacer()
                        Button(store.isUnlinking ? "Unlinking…" : "Unlink") {
                            Task { await store.unlinkGoogle() }
                        }
                        .font(.subheadline.weight(.medium))
                        .foregroundStyle(colors.error)
                        .disabled(store.isUnlinking)
                    }
                    .listRowBackground(colors.surface)
                }

                Section {
                    if store.isLoadingDocs && store.docs.isEmpty {
                        HStack {
                            Spacer()
                            ProgressView()
                            Spacer()
                        }
                        .listRowBackground(colors.surface)
                    } else if store.docs.isEmpty {
                        Text("No Google Docs found in Drive.")
                            .foregroundStyle(colors.textSecondary)
                            .listRowBackground(colors.surface)
                    } else if store.filteredDocs.isEmpty {
                        Text("No Google Docs match your search.")
                            .foregroundStyle(colors.textSecondary)
                            .listRowBackground(colors.surface)
                    } else {
                        ForEach(store.filteredDocs) { doc in
                            VStack(alignment: .leading, spacing: Spacing.md) {
                                Button {
                                    store.toggleSelection(doc.id)
                                } label: {
                                    HStack(alignment: .top, spacing: Spacing.md) {
                                        AppIcon(
                                            name: store.selectedIds.contains(doc.id)
                                                ? .circleCheck
                                                : .circle,
                                            size: 22
                                        )
                                            .foregroundStyle(
                                                store.selectedIds.contains(doc.id)
                                                    ? colors.accentText
                                                    : colors.textMuted
                                            )

                                        VStack(alignment: .leading, spacing: Spacing.xs) {
                                            Text(doc.name)
                                                .font(.body.weight(.medium))
                                                .foregroundStyle(colors.textPrimary)
                                                .multilineTextAlignment(.leading)
                                            Text(GoogleDocsDate.display(doc.modifiedTime))
                                                .font(.caption)
                                                .foregroundStyle(colors.textMuted)
                                            if doc.isLinked {
                                                Text("Already linked")
                                                    .font(.caption.weight(.medium))
                                                    .foregroundStyle(colors.accentText)
                                            }
                                        }
                                        Spacer(minLength: 0)
                                    }
                                    .contentShape(Rectangle())
                                }
                                .buttonStyle(.plain)

                                if store.selectedIds.contains(doc.id) {
                                    VStack(alignment: .leading, spacing: Spacing.xs) {
                                        Picker(
                                            "Direction",
                                            selection: Binding(
                                                get: { store.direction(for: doc.id) },
                                                set: { store.setDirection($0, for: doc.id) }
                                            )
                                        ) {
                                            ForEach(store.availableDirections(for: doc)) { direction in
                                                Text(direction.displayName).tag(direction)
                                            }
                                        }
                                        .pickerStyle(.segmented)

                                        Text(store.direction(for: doc.id).detail)
                                            .font(.caption)
                                            .foregroundStyle(colors.textSecondary)
                                    }
                                }
                            }
                            .padding(.vertical, Spacing.xs)
                            .listRowBackground(colors.surface)
                        }
                    }
                } header: {
                    Text("Select documents")
                } footer: {
                    Text("Linked documents keep their last sync strategy. Change it per document before syncing.")
                        .foregroundStyle(colors.textMuted)
                }
            }
            .scrollContentBackground(.hidden)
            .refreshable { await store.loadDocs() }
        }
    }

    private var stickyHeader: some View {
        VStack(alignment: .leading, spacing: Spacing.md) {
            Text("Select documents and choose a sync strategy for each. Linked documents keep their last strategy.")
                .font(.subheadline)
                .foregroundStyle(colors.textSecondary)

            HStack(spacing: Spacing.sm) {
                AppIcon(name: .search, size: 16)
                    .foregroundStyle(colors.textMuted)
                TextField("Search Google Docs", text: $store.searchQuery)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
                    .foregroundStyle(colors.textPrimary)
            }
            .padding(.horizontal, Spacing.md)
            .padding(.vertical, Spacing.sm)
            .background(colors.surface)
            .clipShape(RoundedRectangle(cornerRadius: Radius.md, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: Radius.md, style: .continuous)
                    .stroke(colors.border, lineWidth: 1)
            )

            MTButton(
                title: store.isSyncing ? "Syncing…" : "Sync all",
                style: .primary,
                isLoading: store.isSyncing,
                isDisabled: store.selectedIds.isEmpty,
                colors: colors
            ) {
                Task { await store.syncSelected() }
            }
        }
        .padding(.horizontal, Spacing.lg)
        .padding(.top, Spacing.md)
        .padding(.bottom, Spacing.sm)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(colors.background)
    }
}
