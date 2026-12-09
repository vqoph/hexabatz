import AuthenticationServices
import Foundation
import UIKit

/// Presents Google OAuth link via `ASWebAuthenticationSession`.
/// Callback scheme: `hexabatz://auth/google/link?linked=1`.
enum GoogleLinkAuthSession {
    static let callbackURLScheme = "hexabatz"
    static let callbackPathPrefix = "/auth/google/link"

    /// Starts the system browser OAuth flow and returns whether linking succeeded.
    @MainActor
    static func link(accessToken: String) async throws -> Bool {
        let url = GoogleIntegrationsAPI.linkURL(accessToken: accessToken)
        let callbackURL = try await startSession(url: url)
        return parseLinked(from: callbackURL)
    }

    @MainActor
    private static func startSession(url: URL) async throws -> URL {
        try await withCheckedThrowingContinuation { continuation in
            let box = SessionBox()
            let session = ASWebAuthenticationSession(
                url: url,
                callbackURLScheme: callbackURLScheme
            ) { callbackURL, error in
                box.release()
                if let error {
                    let nsError = error as NSError
                    if nsError.domain == ASWebAuthenticationSessionErrorDomain,
                       nsError.code == ASWebAuthenticationSessionError.canceledLogin.rawValue
                    {
                        continuation.resume(throwing: CancellationError())
                        return
                    }
                    continuation.resume(throwing: error)
                    return
                }
                guard let callbackURL else {
                    continuation.resume(throwing: GoogleLinkAuthError.missingCallback)
                    return
                }
                continuation.resume(returning: callbackURL)
            }
            session.prefersEphemeralWebBrowserSession = false
            session.presentationContextProvider = PresentationAnchor.shared
            box.retain(session)
            guard session.start() else {
                box.release()
                continuation.resume(throwing: GoogleLinkAuthError.failedToStart)
                return
            }
        }
    }

    private static func parseLinked(from url: URL) -> Bool {
        guard let components = URLComponents(url: url, resolvingAgainstBaseURL: false) else {
            return false
        }
        let linked = components.queryItems?.first(where: { $0.name == "linked" })?.value
        return linked == "1"
    }
}

enum GoogleLinkAuthError: LocalizedError {
    case missingCallback
    case failedToStart
    case missingAccessToken

    var errorDescription: String? {
        switch self {
        case .missingCallback:
            "Google link did not return a callback URL."
        case .failedToStart:
            "Could not open the Google sign-in browser."
        case .missingAccessToken:
            "Sign in again before linking Google."
        }
    }
}

/// Keeps `ASWebAuthenticationSession` alive until the callback fires.
private final class SessionBox: @unchecked Sendable {
    private var session: ASWebAuthenticationSession?

    func retain(_ session: ASWebAuthenticationSession) {
        self.session = session
    }

    func release() {
        session = nil
    }
}

/// Provides a window for `ASWebAuthenticationSession`.
@MainActor
private final class PresentationAnchor: NSObject, ASWebAuthenticationPresentationContextProviding {
    static let shared = PresentationAnchor()

    func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
        let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
        if let key = scenes.flatMap(\.windows).first(where: \.isKeyWindow) {
            return key
        }
        if let first = scenes.flatMap(\.windows).first {
            return first
        }
        return ASPresentationAnchor()
    }
}
