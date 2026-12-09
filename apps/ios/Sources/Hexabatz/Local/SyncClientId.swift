import Foundation

/// Stable per-install client id: meta.json / PUT body sync hint, and `X-Client-Id`
/// for SSE echo suppression (same id on every request from this install).
enum SyncClientId {
    private static let key = "hexabatz.sync.clientId"

    static var current: String {
        if let existing = UserDefaults.standard.string(forKey: key), !existing.isEmpty {
            return existing
        }
        let id = UUID().uuidString.lowercased()
        UserDefaults.standard.set(id, forKey: key)
        return id
    }
}
