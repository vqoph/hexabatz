import Foundation

/// Shared HTTP client for NestJS `/api` routes.
/// Injects Bearer access token, refreshes once on 401, then retries; otherwise signals logout.
actor APIClient {
    static let shared = APIClient()

    /// Short timeouts so LAN / unreachable hosts fail fast instead of hanging the UI.
    static let requestTimeout: TimeInterval = 12
    static let resourceTimeout: TimeInterval = 20

    private let session: URLSession
    private let decoder: JSONDecoder
    private let encoder: JSONEncoder

    private var refreshTask: Task<AuthTokens, Error>?
    private var onUnauthorized: (@Sendable () -> Void)?

    init(session: URLSession? = nil) {
        if let session {
            self.session = session
        } else {
            let config = URLSessionConfiguration.default
            config.timeoutIntervalForRequest = Self.requestTimeout
            config.timeoutIntervalForResource = Self.resourceTimeout
            config.waitsForConnectivity = false
            self.session = URLSession(configuration: config)
        }
        self.decoder = JSONCoding.makeDecoder()
        self.encoder = JSONCoding.makeEncoder()
    }

    func setOnUnauthorized(_ handler: (@Sendable () -> Void)?) {
        onUnauthorized = handler
    }

    // MARK: - Public request API

    func request<T: Decodable>(
        method: String,
        path: String,
        body: (any Encodable & Sendable)? = nil,
        headers: [String: String] = [:],
        authenticated: Bool = true,
        allowRetry: Bool = true
    ) async throws -> T {
        let (data, _) = try await perform(
            method: method,
            path: path,
            body: body,
            headers: headers,
            authenticated: authenticated,
            allowRetry: allowRetry
        )
        do {
            return try decoder.decode(T.self, from: data)
        } catch {
            throw APIError.decoding(error.localizedDescription)
        }
    }

    /// Like `request`, but also returns the HTTP response (for ETag / revision headers).
    func requestWithResponse<T: Decodable>(
        method: String,
        path: String,
        body: (any Encodable & Sendable)? = nil,
        headers: [String: String] = [:],
        authenticated: Bool = true,
        allowRetry: Bool = true
    ) async throws -> (value: T, response: HTTPURLResponse) {
        let (data, response) = try await perform(
            method: method,
            path: path,
            body: body,
            headers: headers,
            authenticated: authenticated,
            allowRetry: allowRetry
        )
        do {
            let value = try decoder.decode(T.self, from: data)
            return (value, response)
        } catch {
            throw APIError.decoding(error.localizedDescription)
        }
    }

    /// For endpoints that return 204 / empty body (e.g. logout).
    func requestVoid(
        method: String,
        path: String,
        body: (any Encodable & Sendable)? = nil,
        headers: [String: String] = [:],
        authenticated: Bool = true,
        allowRetry: Bool = true
    ) async throws {
        _ = try await perform(
            method: method,
            path: path,
            body: body,
            headers: headers,
            authenticated: authenticated,
            allowRetry: allowRetry
        )
    }

    // MARK: - Core

    private func perform(
        method: String,
        path: String,
        body: (any Encodable & Sendable)?,
        headers: [String: String],
        authenticated: Bool,
        allowRetry: Bool
    ) async throws -> (Data, HTTPURLResponse) {
        var request = URLRequest(url: APIConfig.endpoint(path))
        request.httpMethod = method
        request.timeoutInterval = Self.requestTimeout
        request.setValue("application/json", forHTTPHeaderField: "Accept")

        for (key, value) in headers {
            request.setValue(value, forHTTPHeaderField: key)
        }

        // Per-install id so SSE peers can ignore this client's own echoes.
        if request.value(forHTTPHeaderField: "X-Client-Id") == nil {
            request.setValue(SyncClientId.current, forHTTPHeaderField: "X-Client-Id")
        }

        if let body {
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
            request.httpBody = try encoder.encode(AnyEncodable(body))
        }

        if authenticated, let token = KeychainStore.accessToken, !token.isEmpty {
            request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        }

        let (data, response): (Data, URLResponse)
        do {
            (data, response) = try await session.data(for: request)
        } catch {
            throw APIError.fromTransport(error)
        }
        guard let http = response as? HTTPURLResponse else {
            throw APIError.invalidResponse
        }

        if http.statusCode == 401, authenticated {
            if allowRetry {
                do {
                    _ = try await refreshTokens()
                    return try await perform(
                        method: method,
                        path: path,
                        body: body,
                        headers: headers,
                        authenticated: authenticated,
                        allowRetry: false
                    )
                } catch let error as APIError where !error.isSessionInvalid {
                    // Transport / timeout while refreshing — keep tokens; let caller retry.
                    throw error
                } catch {
                    signalUnauthorized()
                    throw APIError.unauthorized
                }
            }
            signalUnauthorized()
            throw APIError.unauthorized
        }

        guard (200 ..< 300).contains(http.statusCode) else {
            if http.statusCode == 409 {
                let conflict = Self.parseConflict(from: data)
                throw APIError.conflict(conflict)
            }
            if http.statusCode == 423 {
                let held = Self.parseLockHeld(from: data)
                throw APIError.locked(held)
            }
            let message = Self.parseErrorMessage(from: data)
            throw APIError.httpStatus(http.statusCode, message)
        }

        return (data, http)
    }

    /// GET endpoints that return plain text (e.g. `/documents/:id/raw`).
    func requestPlainText(
        method: String,
        path: String,
        headers: [String: String] = [:],
        authenticated: Bool = true,
        allowRetry: Bool = true
    ) async throws -> String {
        let (data, _) = try await perform(
            method: method,
            path: path,
            body: nil,
            headers: headers,
            authenticated: authenticated,
            allowRetry: allowRetry
        )
        guard let text = String(data: data, encoding: .utf8) else {
            throw APIError.decoding("Response was not valid UTF-8 text")
        }
        return text
    }

    /// GET (or other) endpoints that return raw bytes (e.g. PNG thumbnails).
    func requestData(
        method: String,
        path: String,
        headers: [String: String] = [:],
        authenticated: Bool = true,
        allowRetry: Bool = true
    ) async throws -> Data {
        let (data, _) = try await perform(
            method: method,
            path: path,
            body: nil,
            headers: headers,
            authenticated: authenticated,
            allowRetry: allowRetry
        )
        return data
    }

    /// Performs `POST /api/auth/refresh` without going through the 401 retry loop.
    /// Concurrent callers share a single in-flight refresh task.
    func refreshTokens() async throws -> AuthTokens {
        if let refreshTask {
            return try await refreshTask.value
        }

        let task = Task {
            try await self.executeRefresh()
        }
        refreshTask = task
        do {
            let tokens = try await task.value
            refreshTask = nil
            return tokens
        } catch {
            refreshTask = nil
            throw error
        }
    }

    private func executeRefresh() async throws -> AuthTokens {
        guard let refreshToken = KeychainStore.refreshToken, !refreshToken.isEmpty else {
            throw APIError.noRefreshToken
        }

        var request = URLRequest(url: APIConfig.endpoint("/auth/refresh"))
        request.httpMethod = "POST"
        request.timeoutInterval = Self.requestTimeout
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try encoder.encode(RefreshRequest(refreshToken: refreshToken))

        let (data, response): (Data, URLResponse)
        do {
            (data, response) = try await session.data(for: request)
        } catch {
            throw APIError.fromTransport(error)
        }
        guard let http = response as? HTTPURLResponse else {
            throw APIError.invalidResponse
        }
        guard (200 ..< 300).contains(http.statusCode) else {
            let message = Self.parseErrorMessage(from: data)
            throw APIError.httpStatus(http.statusCode, message)
        }

        do {
            let auth = try decoder.decode(AuthResponse.self, from: data)
            try KeychainStore.saveTokens(auth.tokens)
            return auth.tokens
        } catch let error as KeychainError {
            throw error
        } catch {
            throw APIError.decoding(error.localizedDescription)
        }
    }

    private func signalUnauthorized() {
        onUnauthorized?()
    }

    private static func parseErrorMessage(from data: Data) -> String? {
        guard
            let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any]
        else { return nil }

        if let message = json["message"] as? String {
            return message
        }
        if let messages = json["message"] as? [String] {
            return messages.joined(separator: ", ")
        }
        return nil
    }

    private static func parseConflict(from data: Data) -> DocumentRevisionConflict? {
        if let conflict = try? JSONCoding.makeDecoder().decode(DocumentRevisionConflict.self, from: data) {
            return conflict
        }
        guard
            let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any]
        else { return nil }

        if let nested = json["message"] as? [String: Any],
           let nestedData = try? JSONSerialization.data(withJSONObject: nested),
           let conflict = try? JSONCoding.makeDecoder().decode(DocumentRevisionConflict.self, from: nestedData) {
            return conflict
        }

        guard let serverRevision = json["serverRevision"] as? Int else {
            return nil
        }
        let updatedAt: String
        if let s = json["serverUpdatedAt"] as? String {
            updatedAt = s
        } else {
            updatedAt = ""
        }
        return DocumentRevisionConflict(
            message: json["message"] as? String,
            serverRevision: serverRevision,
            serverUpdatedAt: updatedAt,
            snapshotUrl: json["snapshotUrl"] as? String
        )
    }

    private static func parseLockHeld(from data: Data) -> DocumentLockHeld? {
        if let held = try? JSONCoding.makeDecoder().decode(DocumentLockHeld.self, from: data) {
            return held
        }
        guard
            let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any]
        else { return nil }

        if let nested = json["message"] as? [String: Any],
           let nestedData = try? JSONSerialization.data(withJSONObject: nested),
           let held = try? JSONCoding.makeDecoder().decode(DocumentLockHeld.self, from: nestedData) {
            return held
        }

        guard let lockedBy = json["lockedBy"] as? String,
              let lockExpiresAt = json["lockExpiresAt"] as? String
        else { return nil }
        return DocumentLockHeld(
            message: json["message"] as? String,
            lockedBy: lockedBy,
            lockedAt: json["lockedAt"] as? String,
            lockExpiresAt: lockExpiresAt
        )
    }
}

/// Type-erased `Encodable` for heterogeneous request bodies.
private struct AnyEncodable: Encodable {
    private let encodeFunc: (Encoder) throws -> Void

    init(_ wrapped: any Encodable) {
        encodeFunc = wrapped.encode
    }

    func encode(to encoder: Encoder) throws {
        try encodeFunc(encoder)
    }
}

