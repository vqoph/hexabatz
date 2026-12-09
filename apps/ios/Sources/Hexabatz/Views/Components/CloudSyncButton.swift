import SwiftUI

/// Autosave / manual-save feedback states for the editor toolbar.
enum SaveStatus: Equatable, Sendable {
    case idle
    case saving
    case saved
    case error(String?)
}

/// Single toolbar control for local save + cloud sync feedback.
/// Floppy icons mean local persist only; cloud icons mean a successful server PUT (or in-flight upload).
struct CloudSyncButton: View {
    var status: SaveStatus
    var hasUnsavedChanges: Bool
    /// Local persist succeeded but a cloud PUT has not completed yet for those edits.
    var isAwaitingCloudSync: Bool
    /// True while `DocumentSyncEngine` has a PUT/DELETE in flight for this document.
    var isUploading: Bool
    var isInteractionEnabled: Bool
    var colors: AppTheme.Palette
    var onSync: () -> Void

    @State private var syncPulseOpaque = true

    var body: some View {
        Button(action: onSync) {
            icon
                .frame(width: 28, height: 28)
                // Scope pulse to this opacity only — `withAnimation` in `.task` was leaking
                // into editor chrome geometry and nudging UITextView contentOffset (caret jump).
                .animation(isPulsing ? .easeInOut(duration: 0.7) : nil, value: syncPulseOpaque)
        }
        .buttonStyle(.plain)
        .disabled(!isEnabled)
        .accessibilityLabel(accessibilityLabel)
        .accessibilityHint(accessibilityHint)
        .task(id: isPulsing) {
            guard isPulsing else {
                syncPulseOpaque = true
                return
            }
            // Lucide is not an SF Symbol — pulse via opacity instead of `.symbolEffect`.
            while !Task.isCancelled {
                syncPulseOpaque.toggle()
                try? await Task.sleep(for: .milliseconds(700))
            }
            syncPulseOpaque = true
        }
    }

    private var phase: Phase {
        switch status {
        case .saving:
            return .localSaving
        case .error(let message):
            return .error(message)
        case .saved:
            if isUploading { return .uploading }
            // Don't show cloud check until PUT success — floppy while only local.
            if isAwaitingCloudSync || hasUnsavedChanges { return .localSaved }
            return .synced(emphasized: true)
        case .idle:
            if hasUnsavedChanges { return .localPending }
            if isUploading { return .uploading }
            if isAwaitingCloudSync { return .localSaved }
            return .synced(emphasized: false)
        }
    }

    private var isPulsing: Bool {
        switch phase {
        case .localSaving, .uploading: return true
        case .localPending, .localSaved, .synced, .error: return false
        }
    }

    private var isEnabled: Bool {
        guard isInteractionEnabled else { return false }
        switch phase {
        case .localPending, .localSaved, .error:
            return true
        case .synced, .localSaving, .uploading:
            return false
        }
    }

    @ViewBuilder
    private var icon: some View {
        switch phase {
        case .synced(let emphasized):
            AppIcon(name: .cloudCheck, size: 18)
                .foregroundStyle(emphasized ? colors.success : colors.textMuted)
        case .localPending:
            AppIcon(name: .save, size: 18)
                .foregroundStyle(colors.accent)
        case .localSaving:
            AppIcon(name: .save, size: 18)
                .foregroundStyle(colors.textMuted)
                .opacity(syncPulseOpaque ? 1 : 0.35)
        case .localSaved:
            AppIcon(name: .saveCheck, size: 18)
                .foregroundStyle(colors.success)
        case .uploading:
            AppIcon(name: .cloudUpload, size: 18)
                .foregroundStyle(colors.textMuted)
                .opacity(syncPulseOpaque ? 1 : 0.35)
        case .error:
            AppIcon(name: .cloudAlert, size: 18)
                .foregroundStyle(colors.error)
        }
    }

    private var accessibilityLabel: String {
        switch phase {
        case .synced:
            return "Synced"
        case .localPending:
            return "Save locally"
        case .localSaving:
            return "Saving"
        case .localSaved:
            return "Saved on device"
        case .uploading:
            return "Uploading"
        case .error(let message):
            if let message, !message.isEmpty { return message }
            return "Sync failed"
        }
    }

    private var accessibilityHint: String {
        switch phase {
        case .localPending, .localSaved:
            return "Saves locally and queues upload"
        case .error:
            return "Retries sync"
        case .synced, .localSaving, .uploading:
            return ""
        }
    }

    private enum Phase: Equatable {
        /// In sync with server.
        case synced(emphasized: Bool)
        /// Dirty local edits not yet persisted.
        case localPending
        /// Local SQLite persist in progress.
        case localSaving
        /// Local persist done; waiting for / between cloud PUT cycles.
        case localSaved
        /// Cloud PUT in flight.
        case uploading
        case error(String?)
    }
}
