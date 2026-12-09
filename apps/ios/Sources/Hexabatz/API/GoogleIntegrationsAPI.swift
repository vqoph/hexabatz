import Foundation

/// NestJS Google Drive/Docs integration under `/api/integrations/google`.
enum GoogleIntegrationsAPI {
    /// `GET /api/integrations/google/status` → `GoogleLinkStatus`
    static func status() async throws -> GoogleLinkStatus {
        try await APIClient.shared.request(
            method: "GET",
            path: "/integrations/google/status",
            authenticated: true
        )
    }

    /// `DELETE /api/integrations/google` → 204
    static func unlink() async throws {
        try await APIClient.shared.requestVoid(
            method: "DELETE",
            path: "/integrations/google",
            authenticated: true
        )
    }

    /// `GET /api/integrations/google/docs` → `[GoogleDocListItem]`
    static func listDocs() async throws -> [GoogleDocListItem] {
        try await APIClient.shared.request(
            method: "GET",
            path: "/integrations/google/docs",
            authenticated: true
        )
    }

    /// `POST /api/integrations/google/sync` → `[GoogleSyncItemResult]`
    static func sync(_ body: GoogleSyncRequest) async throws -> [GoogleSyncItemResult] {
        try await APIClient.shared.request(
            method: "POST",
            path: "/integrations/google/sync",
            body: body,
            authenticated: true
        )
    }

    /// Builds the ASWebAuthenticationSession start URL for Google link.
    /// Uses `?client=mobile&accessToken=` because the system browser cannot send Authorization headers.
    static func linkURL(accessToken: String) -> URL {
        var components = URLComponents(
            url: APIConfig.endpoint("/auth/google/link"),
            resolvingAgainstBaseURL: false
        )!
        components.queryItems = [
            URLQueryItem(name: "client", value: "mobile"),
            URLQueryItem(name: "accessToken", value: accessToken),
        ]
        return components.url!
    }
}
