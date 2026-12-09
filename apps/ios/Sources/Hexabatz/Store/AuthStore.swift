import Foundation
import Observation

/// Session state: tokens in Keychain, user profile in memory.
@Observable
@MainActor
final class AuthStore {
    private(set) var isAuthenticated = false
    private(set) var currentUser: User?
    private(set) var isRestoringSession = false
    /// True when restore failed for a reachable-network reason; tokens kept for retry.
    private(set) var sessionRestoreFailed = false

    /// Last auth error message suitable for UI.
    var lastError: String?

    /// Hard ceiling so restore never leaves the spinner up forever (covers TCP hang, ATS, LAN prompt).
    private static let restoreTimeoutSeconds: TimeInterval = 15

    init() {
        Task { await wireUnauthorizedHandler() }
    }

    // MARK: - Public API

    func login(email: String, password: String) async throws {
        lastError = nil
        sessionRestoreFailed = false
        do {
            let response = try await AuthAPI.login(email: email, password: password)
            try applyAuthenticated(response)
            await wireUnauthorizedHandler()
        } catch {
            lastError = error.localizedDescription
            throw error
        }
    }

    /// Registers a pending account (login requires super-admin approval).
    func register(email: String, password: String, name: String?) async throws {
        lastError = nil
        do {
            _ = try await AuthAPI.register(email: email, password: password, name: name)
        } catch {
            lastError = error.localizedDescription
            throw error
        }
    }

    func logout() async {
        lastError = nil
        sessionRestoreFailed = false
        do {
            try await AuthAPI.logout()
        } catch {
            // Best-effort server logout; always clear local session.
        }
        clearLocalSession()
    }

    /// Restores session from Keychain tokens via `GET /profile/me` (refresh on 401).
    /// Network/timeout failures surface retry UI; invalid tokens clear the session.
    func restoreSession() async {
        guard !isRestoringSession else { return }
        isRestoringSession = true
        sessionRestoreFailed = false
        defer { isRestoringSession = false }

        guard KeychainStore.accessToken != nil || KeychainStore.refreshToken != nil else {
            clearLocalSession()
            return
        }

        await wireUnauthorizedHandler()

        do {
            let user = try await withTimeout(seconds: Self.restoreTimeoutSeconds) {
                try await AuthAPI.me()
            }
            currentUser = user
            isAuthenticated = true
            lastError = nil
            sessionRestoreFailed = false
        } catch let error as APIError where error.isSessionInvalid {
            clearLocalSession()
            lastError = error.localizedDescription
        } catch is CancellationError {
            // App teardown / superseded restore — leave tokens; spinner clears via defer.
        } catch {
            lastError = error.localizedDescription
            sessionRestoreFailed = true
            isAuthenticated = false
            currentUser = nil
        }
    }

    /// Clears Keychain and returns to the login screen after a failed restore.
    func abandonRestoredSession() {
        clearLocalSession()
        sessionRestoreFailed = false
        lastError = nil
    }

    /// Updates the access token after document create (`{ document, accessToken }`).
    /// Do not write Keychain from DocumentStore directly.
    func updateAccessToken(_ accessToken: String) {
        guard !accessToken.isEmpty else { return }
        try? KeychainStore.setAccessToken(accessToken)
    }

    // MARK: - Private

    private func applyAuthenticated(_ response: AuthResponse) throws {
        try KeychainStore.saveTokens(response.tokens)
        currentUser = response.user
        isAuthenticated = true
        sessionRestoreFailed = false
    }

    private func clearLocalSession() {
        KeychainStore.clearTokens()
        currentUser = nil
        isAuthenticated = false
        sessionRestoreFailed = false
    }

    private func handleUnauthorized() {
        clearLocalSession()
    }

    private func wireUnauthorizedHandler() async {
        await APIClient.shared.setOnUnauthorized { [weak self] in
            Task { @MainActor in
                self?.handleUnauthorized()
            }
        }
    }

    /// Cancels `operation` if it does not finish within `seconds`.
    private func withTimeout<T: Sendable>(
        seconds: TimeInterval,
        operation: @escaping @Sendable () async throws -> T
    ) async throws -> T {
        try await withThrowingTaskGroup(of: T.self) { group in
            group.addTask {
                try await operation()
            }
            group.addTask {
                try await Task.sleep(nanoseconds: UInt64(seconds * 1_000_000_000))
                throw APIError.timeout
            }
            guard let result = try await group.next() else {
                throw APIError.timeout
            }
            group.cancelAll()
            return result
        }
    }
}
