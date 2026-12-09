import SwiftUI

@main
struct HexabatzApp: App {
    @State private var authStore: AuthStore
    @State private var documentStore: DocumentStore
    @State private var editorStore: EditorStore
    private let settingsStore = SettingsStore.shared

    init() {
        DocumentTypography.registerBundledFontsIfNeeded()
        let auth = AuthStore()
        _authStore = State(initialValue: auth)
        _documentStore = State(initialValue: DocumentStore(authStore: auth))
        _editorStore = State(initialValue: EditorStore())
        // Start reachability early so offline edits can enqueue and drain on reconnect.
        DocumentSyncEngine.shared.start()
    }

    var body: some Scene {
        WindowGroup {
            RootView()
                .environment(authStore)
                .environment(documentStore)
                .environment(editorStore)
                .environment(settingsStore)
                .task {
                    settingsStore.load()
                    await authStore.restoreSession()
                }
        }
    }
}
