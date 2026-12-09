import Foundation
import Security

/// Keychain helpers for auth tokens (`com.vincent.hexabatz`).
enum KeychainStore {
    private static let service = "com.vincent.hexabatz"

    private static let accessTokenKey = "accessToken"
    private static let refreshTokenKey = "refreshToken"

    // MARK: - Auth tokens

    static var accessToken: String? {
        getString(accessTokenKey)
    }

    static var refreshToken: String? {
        getString(refreshTokenKey)
    }

    static func saveTokens(_ tokens: AuthTokens) throws {
        try setString(tokens.accessToken, for: accessTokenKey)
        try setString(tokens.refreshToken, for: refreshTokenKey)
    }

    static func setAccessToken(_ token: String) throws {
        try setString(token, for: accessTokenKey)
    }

    static func clearTokens() {
        delete(accessTokenKey)
        delete(refreshTokenKey)
    }

    // MARK: - Generic

    static func setString(_ value: String, for key: String) throws {
        guard let data = value.data(using: .utf8) else { return }
        try setData(data, for: key)
    }

    static func getString(_ key: String) -> String? {
        guard let data = getData(key) else { return nil }
        return String(data: data, encoding: .utf8)
    }

    static func setData(_ data: Data, for key: String) throws {
        delete(key)
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: key,
            kSecValueData as String: data,
            kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly,
        ]
        let status = SecItemAdd(query as CFDictionary, nil)
        guard status == errSecSuccess else {
            throw KeychainError.saveFailed(status)
        }
    }

    static func getData(_ key: String) -> Data? {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: key,
            kSecReturnData as String: true,
            kSecMatchLimit as String: kSecMatchLimitOne,
        ]
        var result: AnyObject?
        let status = SecItemCopyMatching(query as CFDictionary, &result)
        guard status == errSecSuccess else { return nil }
        return result as? Data
    }

    @discardableResult
    static func delete(_ key: String) -> Bool {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: key,
        ]
        return SecItemDelete(query as CFDictionary) == errSecSuccess
    }
}

enum KeychainError: LocalizedError {
    case saveFailed(OSStatus)

    var errorDescription: String? {
        switch self {
        case .saveFailed(let status):
            "Keychain save failed (status \(status))"
        }
    }
}
