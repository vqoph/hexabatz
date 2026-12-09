import Foundation
import os

/// Shared editor performance instrumentation for Instruments signposts and syslog.
@MainActor
enum EditorPerformanceLog {
    /// `nonisolated(unsafe)` so the off-main-actor `logger` can share the same value.
    nonisolated(unsafe) private static let subsystem =
        Bundle.main.bundleIdentifier ?? "Hexabatz"
    /// `Logger` is thread-safe; `nonisolated(unsafe)` lets `info` run off the main actor
    /// (e.g. the events SSE stream) without hopping via `MainActor.run`.
    nonisolated(unsafe) private static let logger = Logger(
        subsystem: subsystem,
        category: "editor"
    )
    private static let signposter = OSSignposter(subsystem: subsystem, category: "editor")

    nonisolated static func info(_ message: String) {
        logger.info("\(message, privacy: .public)")
    }

    static func measureSync<T>(
        _ name: StaticString,
        logLabel: String,
        charCount: Int? = nil,
        extra: String? = nil,
        minLogMs: Int = 0,
        _ work: () throws -> T
    ) rethrows -> T {
        let state = signposter.beginInterval(name)
        let start = ContinuousClock.now
        defer {
            signposter.endInterval(name, state)
            logDuration(
                label: logLabel,
                since: start,
                charCount: charCount,
                extra: extra,
                minLogMs: minLogMs
            )
        }
        return try work()
    }

    static func measureAsync<T>(
        _ name: StaticString,
        logLabel: String,
        charCount: Int? = nil,
        extra: String? = nil,
        minLogMs: Int = 0,
        _ work: () async throws -> T
    ) async rethrows -> T {
        let state = signposter.beginInterval(name)
        let start = ContinuousClock.now
        defer {
            signposter.endInterval(name, state)
            logDuration(
                label: logLabel,
                since: start,
                charCount: charCount,
                extra: extra,
                minLogMs: minLogMs
            )
        }
        return try await work()
    }

    /// Milliseconds since `start` — same formula as `logDuration`.
    static func elapsedMilliseconds(since start: ContinuousClock.Instant) -> Int {
        let elapsed = start.duration(to: ContinuousClock.now)
        return Int(
            elapsed.components.seconds * 1000
                + elapsed.components.attoseconds / 1_000_000_000_000_000
        )
    }

    private static func logDuration(
        label: String,
        since start: ContinuousClock.Instant,
        charCount: Int?,
        extra: String?,
        minLogMs: Int
    ) {
        let ms = elapsedMilliseconds(since: start)
        guard ms >= minLogMs else { return }
        if let charCount, let extra {
            info("\(label) \(ms)ms chars=\(charCount) \(extra)")
        } else if let charCount {
            info("\(label) \(ms)ms chars=\(charCount)")
        } else if let extra {
            info("\(label) \(ms)ms \(extra)")
        } else {
            info("\(label) \(ms)ms")
        }
    }
}
