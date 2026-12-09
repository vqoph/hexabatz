import Foundation
import Observation

enum AppThemeMode: String, Codable, CaseIterable, Identifiable, Sendable {
    case system
    case light
    case dark

    var id: String { rawValue }

    var displayName: String {
        switch self {
        case .system: "System"
        case .light: "Light"
        case .dark: "Dark"
        }
    }
}

@Observable
@MainActor
final class SettingsStore {
    static let shared = SettingsStore()

    private static let storageKey = "hexabatz:settings"

    var theme: AppThemeMode = .system
    /// When `true` (default), the system QuickType / autocorrect bar is enabled in the editor.
    /// Smart quotes and smart dashes stay off either way (markdown-safe).
    var wordSuggestionsEnabled: Bool = true
    /// Wrapper shown around note numbers in visual mode (`[1]` vs `(1)`).
    var noteCitationStyle: NoteCitationStyle = .default
    /// NestJS API origin (no trailing slash). Same resolution as `APIConfig.baseURL`.
    var apiBaseURL: URL = APIConfig.baseURL
    var loaded = false

    private init() {}

    func load() {
        defer { loaded = true }
        if let raw = UserDefaults.standard.string(forKey: Self.storageKey),
           let data = raw.data(using: .utf8),
           let saved = try? JSONDecoder().decode(Persisted.self, from: data)
        {
            theme = saved.theme
            wordSuggestionsEnabled = saved.wordSuggestionsEnabled ?? true
            noteCitationStyle = saved.noteCitationStyle ?? .default
            if let url = URL(string: saved.apiBaseURLString), !saved.apiBaseURLString.isEmpty {
                apiBaseURL = url
            }
        }

        // Secrets wins over persisted Settings (same order as APIConfig.baseURL).
        let resolved = APIConfig.baseURL
        if apiBaseURL != resolved {
            apiBaseURL = resolved
            persist()
        }
    }

    func setTheme(_ theme: AppThemeMode) {
        self.theme = theme
        persist()
    }

    func setWordSuggestionsEnabled(_ enabled: Bool) {
        wordSuggestionsEnabled = enabled
        persist()
    }

    func setNoteCitationStyle(_ style: NoteCitationStyle) {
        noteCitationStyle = style
        persist()
    }

    func setAPIBaseURL(_ url: URL) {
        apiBaseURL = url
        persist()
    }

    /// Parses and persists a base URL string. Returns `false` if the string is not a valid URL.
    @discardableResult
    func setAPIBaseURLString(_ string: String) -> Bool {
        let trimmed = string.trimmingCharacters(in: .whitespacesAndNewlines)
            .trimmingCharacters(in: CharacterSet(charactersIn: "/"))
        guard let url = URL(string: trimmed), url.scheme != nil, url.host != nil else {
            return false
        }
        setAPIBaseURL(url)
        return true
    }

    private func persist() {
        let saved = Persisted(
            theme: theme,
            wordSuggestionsEnabled: wordSuggestionsEnabled,
            noteCitationStyle: noteCitationStyle,
            apiBaseURLString: apiBaseURL.absoluteString
        )
        if let data = try? JSONEncoder().encode(saved),
           let raw = String(data: data, encoding: .utf8)
        {
            UserDefaults.standard.set(raw, forKey: Self.storageKey)
        }
    }

    private struct Persisted: Codable {
        var theme: AppThemeMode
        /// Omitted in older saves → load defaults to `true`.
        var wordSuggestionsEnabled: Bool?
        var noteCitationStyle: NoteCitationStyle?
        var apiBaseURLString: String
    }
}
