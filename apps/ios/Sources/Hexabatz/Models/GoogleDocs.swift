import Foundation

/// Matches NestJS `GoogleStatusResponseDto`.
struct GoogleLinkStatus: Codable, Equatable, Sendable {
    var linked: Bool
    var email: String?
}

/// Matches NestJS `GoogleDocListItemDto`.
struct GoogleDocListItem: Codable, Equatable, Identifiable, Sendable {
    var id: String
    var name: String
    var modifiedTime: String
    var linkedDocumentId: String?
    /// Last stored sync direction for linked docs.
    var direction: GoogleSyncDirection?

    var isLinked: Bool { linkedDocumentId != nil }

    var preferredDirection: GoogleSyncDirection {
        direction ?? .newest
    }

    var modifiedDate: Date? {
        GoogleDocsDate.parse(modifiedTime)
    }
}

/// Sync direction values accepted by `POST /integrations/google/sync`.
enum GoogleSyncDirection: String, Codable, CaseIterable, Identifiable, Sendable {
    case googleToApp = "google_to_app"
    case appToGoogle = "app_to_google"
    case newest = "newest"

    var id: String { rawValue }

    var displayName: String {
        switch self {
        case .googleToApp: "From Google"
        case .appToGoogle: "To Google"
        case .newest: "Newest"
        }
    }

    var detail: String {
        switch self {
        case .googleToApp: "Overwrite Hexabatz with the Google Doc"
        case .appToGoogle: "Push Hexabatz content to Google Docs"
        case .newest: "Keep whichever side was modified last"
        }
    }
}

/// Matches NestJS `GoogleSyncItemDto`.
struct GoogleSyncItemRequest: Codable, Equatable, Sendable {
    var googleFileId: String
    var direction: GoogleSyncDirection
    var documentId: String?
}

/// Matches NestJS `GoogleSyncRequestDto`.
struct GoogleSyncRequest: Codable, Equatable, Sendable {
    var items: [GoogleSyncItemRequest]
}

/// Matches NestJS `GoogleSyncItemResultDto`.
struct GoogleSyncItemResult: Codable, Equatable, Sendable {
    var googleFileId: String
    var documentId: String
    var direction: GoogleSyncDirection
    var action: String
    var title: String
}

enum GoogleDocsDate {
    static func parse(_ raw: String) -> Date? {
        let fractional = ISO8601DateFormatter()
        fractional.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        if let date = fractional.date(from: raw) {
            return date
        }
        let plain = ISO8601DateFormatter()
        plain.formatOptions = [.withInternetDateTime]
        return plain.date(from: raw)
    }

    static func display(_ raw: String) -> String {
        guard let date = parse(raw) else { return raw }
        return display(date)
    }

    static func display(_ date: Date) -> String {
        date.formatted(date: .abbreviated, time: .shortened)
    }
}
