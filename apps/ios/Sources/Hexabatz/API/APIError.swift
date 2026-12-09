import Foundation

enum APIError: LocalizedError, Sendable {
    case invalidResponse
    case httpStatus(Int, String?)
    case conflict(DocumentRevisionConflict?)
    case locked(DocumentLockHeld?)
    case decoding(String)
    case unauthorized
    case noRefreshToken
    case timeout
    case unreachable(String)

    var errorDescription: String? {
        switch self {
        case .invalidResponse:
            "Invalid server response"
        case .httpStatus(let code, let message):
            message ?? "Request failed (\(code))"
        case .conflict(let payload):
            payload?.message ?? "Document was updated elsewhere (revision conflict)"
        case .locked(let payload):
            payload?.message ?? "Document is locked by another user"
        case .decoding(let detail):
            "Failed to decode response: \(detail)"
        case .unauthorized:
            "Session expired. Please sign in again."
        case .noRefreshToken:
            "No refresh token available"
        case .timeout:
            "Request timed out. Check that the API is reachable."
        case .unreachable(let detail):
            detail
        }
    }

    var isConflict: Bool {
        if case .conflict = self { return true }
        return false
    }

    var isLocked: Bool {
        if case .locked = self { return true }
        return false
    }

    var conflictPayload: DocumentRevisionConflict? {
        if case .conflict(let payload) = self { return payload }
        return nil
    }

    var lockHeld: DocumentLockHeld? {
        if case .locked(let payload) = self { return payload }
        return nil
    }

    /// Auth/session is invalid; caller should clear local tokens.
    var isSessionInvalid: Bool {
        switch self {
        case .unauthorized, .noRefreshToken:
            true
        case .httpStatus(let code, _) where code == 401 || code == 403:
            true
        default:
            false
        }
    }

    /// Maps URLSession / Cocoa transport failures to stable API errors.
    static func fromTransport(_ error: Error) -> APIError {
        let nsError = error as NSError
        if nsError.domain == NSURLErrorDomain {
            switch nsError.code {
            case NSURLErrorTimedOut:
                return .timeout
            case NSURLErrorNotConnectedToInternet,
                 NSURLErrorNetworkConnectionLost,
                 NSURLErrorCannotConnectToHost,
                 NSURLErrorCannotFindHost,
                 NSURLErrorDNSLookupFailed,
                 NSURLErrorInternationalRoamingOff,
                 NSURLErrorDataNotAllowed,
                 NSURLErrorSecureConnectionFailed:
                return .unreachable(
                    "Cannot reach API at \(APIConfig.baseURL.absoluteString). Check Wi‑Fi and that the server is running."
                )
            default:
                break
            }
        }
        return .unreachable(error.localizedDescription)
    }
}
