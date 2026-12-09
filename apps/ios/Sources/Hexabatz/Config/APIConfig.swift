import Foundation

/// Default API connection settings. Override via Secrets or Settings (UserDefaults).
enum APIConfig {
    /// NestJS API origin (no trailing slash). Paths are under `/api/...`.
    static let defaultBaseURL = URL(string: "http://localhost:3001")!

    static let apiPathPrefix = "/api"

    /// Must match `SettingsStore` persistence key (`hexabatz:settings`).
    private static let settingsStorageKey = "hexabatz:settings"

    /// Resolved API origin: Secrets → Settings (UserDefaults) → default.
    static var baseURL: URL {
        if let raw = Secrets.apiBaseURL?
            .trimmingCharacters(in: .whitespacesAndNewlines),
           !raw.isEmpty,
           let url = URL(string: raw)
        {
            return url
        }
        if let url = settingsPersistedBaseURL {
            return url
        }
        return defaultBaseURL
    }

    /// Builds an absolute URL under `/api`, e.g. `endpoint("/auth/login")`.
    static func endpoint(_ path: String) -> URL {
        let normalized = path.hasPrefix("/") ? path : "/" + path
        let fullPath = apiPathPrefix + normalized
        if let url = URL(string: fullPath, relativeTo: baseURL)?.absoluteURL {
            return url
        }
        return baseURL.appendingPathComponent(String(fullPath.dropFirst()))
    }

    /// Reads `apiBaseURLString` from SettingsStore's UserDefaults JSON without MainActor.
    private static var settingsPersistedBaseURL: URL? {
        guard
            let raw = UserDefaults.standard.string(forKey: settingsStorageKey),
            let data = raw.data(using: .utf8),
            let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
            let urlString = json["apiBaseURLString"] as? String
        else { return nil }

        let trimmed = urlString.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty, let url = URL(string: trimmed) else { return nil }
        return url
    }
}
