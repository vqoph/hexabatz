import Foundation

/// Matches NestJS `UserResponseDto` (`apps/api/src/api/auth/dto/auth-response.dto.ts`).
struct User: Codable, Identifiable, Equatable, Sendable {
    let id: String
    var email: String
    var name: String?
    var isApproved: Bool?
    var isSuperAdmin: Bool?
}
