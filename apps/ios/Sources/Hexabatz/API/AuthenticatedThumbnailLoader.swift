import Foundation
import UIKit

enum ListThumbnailVariant: String, Sendable {
    case light
    case dark
}

/// Fetches authenticated list-thumbnail PNGs and caches them on disk.
actor AuthenticatedThumbnailLoader {
    static let shared = AuthenticatedThumbnailLoader()

    private let fileManager = FileManager.default

    func load(
        relativePath: String,
        documentId: String,
        variant: ListThumbnailVariant,
        cacheToken: String
    ) async throws -> UIImage? {
        let cacheURL = LocalDocumentPaths.thumbnailCacheURL(documentId: documentId, variant: variant)
        let metaURL = LocalDocumentPaths.thumbnailCacheMetaURL(documentId: documentId, variant: variant)

        if fileManager.fileExists(atPath: cacheURL.path),
           let cachedToken = try? String(contentsOf: metaURL, encoding: .utf8),
           cachedToken == cacheToken,
           let data = try? Data(contentsOf: cacheURL),
           let image = UIImage(data: data)
        {
            return image
        }

        let data = try await APIClient.shared.requestData(
            method: "GET",
            path: Self.apiFetchPath(relativePath),
            headers: ["Accept": "image/png"],
            authenticated: true
        )
        guard let image = UIImage(data: data) else { return nil }

        try LocalDocumentPaths.ensureThumbnailsDirectory()
        try data.write(to: cacheURL, options: .atomic)
        try cacheToken.write(to: metaURL, atomically: true, encoding: .utf8)
        return image
    }

    /// Strips a leading `/api` prefix when present — `APIConfig.endpoint` adds it back.
    private static func apiFetchPath(_ relativePath: String) -> String {
        if relativePath.hasPrefix("/api/") {
            return String(relativePath.dropFirst(4))
        }
        if relativePath.hasPrefix("/") {
            return relativePath
        }
        return "/\(relativePath)"
    }
}
