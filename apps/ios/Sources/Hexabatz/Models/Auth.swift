import Foundation

/// Access + refresh token pair from auth endpoints.
struct AuthTokens: Codable, Equatable, Sendable {
    var accessToken: String
    var refreshToken: String
}

/// Matches NestJS `AuthResponseDto` (`POST /api/auth/login|refresh`).
struct AuthResponse: Codable, Equatable, Sendable {
    var accessToken: String
    var refreshToken: String
    var user: User

    var tokens: AuthTokens {
        AuthTokens(accessToken: accessToken, refreshToken: refreshToken)
    }
}

/// Matches NestJS `LoginDto`.
struct LoginRequest: Codable, Equatable, Sendable {
    var email: String
    var password: String
}

/// Matches NestJS `RegisterDto`.
struct RegisterRequest: Codable, Equatable, Sendable {
    var email: String
    var password: String
    var name: String?
}

/// Matches NestJS `RefreshDto`.
struct RefreshRequest: Codable, Equatable, Sendable {
    var refreshToken: String
}
