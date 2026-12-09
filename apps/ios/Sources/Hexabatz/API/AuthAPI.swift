import Foundation

/// NestJS auth + profile endpoints under `/api`.
enum AuthAPI {
    /// `POST /api/auth/login` → `AuthResponse`
    static func login(email: String, password: String) async throws -> AuthResponse {
        try await APIClient.shared.request(
            method: "POST",
            path: "/auth/login",
            body: LoginRequest(email: email, password: password),
            authenticated: false
        )
    }

    /// `POST /api/auth/register` → `User` (201). Does not return tokens.
    static func register(email: String, password: String, name: String?) async throws -> User {
        try await APIClient.shared.request(
            method: "POST",
            path: "/auth/register",
            body: RegisterRequest(email: email, password: password, name: name),
            authenticated: false
        )
    }

    /// `POST /api/auth/refresh` → `AuthResponse`
    static func refresh(refreshToken: String) async throws -> AuthResponse {
        try await APIClient.shared.request(
            method: "POST",
            path: "/auth/refresh",
            body: RefreshRequest(refreshToken: refreshToken),
            authenticated: false
        )
    }

    /// `POST /api/auth/logout` → 204
    static func logout() async throws {
        try await APIClient.shared.requestVoid(
            method: "POST",
            path: "/auth/logout",
            authenticated: true,
            allowRetry: false
        )
    }

    /// `GET /api/profile/me` → `User`
    static func me() async throws -> User {
        try await APIClient.shared.request(
            method: "GET",
            path: "/profile/me",
            authenticated: true
        )
    }
}
