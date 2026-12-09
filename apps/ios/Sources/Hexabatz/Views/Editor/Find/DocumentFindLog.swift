import Foundation
import os

/// Filterable find-navigation instrumentation for Console / Xcode.
///
/// **Console filter:** `subsystem:<app bundle id> category:documentFind`
/// or message contains `[DocumentFind]`.
///
/// Disable at runtime: `DocumentFindLog.isEnabled = false` (DEBUG builds only emit).
enum DocumentFindLog {
    private static let subsystem = Bundle.main.bundleIdentifier ?? "Hexabatz"
    private static let logger = Logger(subsystem: subsystem, category: "documentFind")

    /// Flip to silence without removing call sites.
    nonisolated(unsafe) static var isEnabled = true

    static func event(_ message: String) {
        #if DEBUG
        guard isEnabled else { return }
        logger.info("[DocumentFind] \(message, privacy: .public)")
        #endif
    }

    /// Escapes control chars and truncates for safe log payloads.
    static func preview(_ string: String, maxUnits: Int = 48) -> String {
        let ns = string as NSString
        let slice: String
        if ns.length <= maxUnits {
            slice = string
        } else {
            slice = ns.substring(to: maxUnits) + "…"
        }
        return slice
            .replacingOccurrences(of: "\\", with: "\\\\")
            .replacingOccurrences(of: "\n", with: "\\n")
            .replacingOccurrences(of: "\r", with: "\\r")
            .replacingOccurrences(of: "\t", with: "\\t")
    }

    static func substringPreview(_ text: String, range: NSRange, maxUnits: Int = 48) -> String {
        let ns = text as NSString
        guard range.location >= 0,
              range.length >= 0,
              NSMaxRange(range) <= ns.length
        else {
            return "<oob loc=\(range.location) len=\(range.length) textLen=\(ns.length)>"
        }
        return preview(ns.substring(with: range), maxUnits: maxUnits)
    }
}
