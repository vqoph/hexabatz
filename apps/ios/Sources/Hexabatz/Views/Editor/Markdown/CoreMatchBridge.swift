import Foundation
import HexabatzCore

/// A decoded core match exposing the raw matched source (used to derive the UTF-16 length).
protocol CoreRawMatch: Decodable {
    var raw: String { get }
}

/// Decoded `ffiMatch*PrefixJson` payload for delimited Pandoc spans (`raw` includes markers,
/// `text` is the inner content).
struct CoreDelimitedMatch: CoreRawMatch {
    let raw: String
    let text: String
}

/// Decoded `ffiMatchCitationPrefixJson` payload.
struct CoreCitationMatch: CoreRawMatch {
    let raw: String
    let key: String
    let locator: String?
}

/// Bridge to the hexabatz-core (UniFFI) Pandoc matchers: JSON decoding and cursor walking.
/// Core is the source of truth for where a span starts and ends; this layer only maps the
/// results back to UTF-16 `NSRange`s.
enum CoreMatchBridge {
    /// UTF-16 content range of `match.text` inside `matchRange` (first occurrence in `raw`).
    static func contentRange(of match: CoreDelimitedMatch, in matchRange: NSRange) -> NSRange? {
        let rawNS = match.raw as NSString
        let textNS = match.text as NSString
        guard textNS.length > 0 else {
            return NSRange(location: matchRange.location, length: 0)
        }
        let local = rawNS.range(of: match.text)
        guard local.location != NSNotFound else { return nil }
        return NSRange(location: matchRange.location + local.location, length: local.length)
    }

    /// Walk `ns` with `ffiPandocInlineStart` + prefix match JSON (core SoT).
    static func forEachDelimitedMatch(
        in ns: NSString,
        kind: String,
        matchJson: (String) -> String,
        body: (CoreDelimitedMatch, NSRange) -> Void
    ) {
        forEachMatch(in: ns, kind: kind, matchJson: matchJson, body: body)
    }

    /// Pandoc citations `[@key]` / `[@key, p. 42]`.
    static func forEachCitationMatch(
        in ns: NSString,
        body: (CoreCitationMatch, NSRange) -> Void
    ) {
        forEachMatch(
            in: ns,
            kind: "citation",
            matchJson: { ffiMatchCitationPrefixJson(src: $0) },
            body: body
        )
    }

    /// Multi-line `$$…$$` inside `range`. `body` receives the full match range and the content
    /// range (falls back to "everything between the `$$` pairs" when the content is not found).
    static func enumerateDisplayMath(
        in ns: NSString,
        range: NSRange,
        body: (NSRange, NSRange) -> Void
    ) {
        var cursor = range.location
        let end = range.location + range.length
        while cursor < end {
            let suffixLen = end - cursor
            let suffix = ns.substring(with: NSRange(location: cursor, length: suffixLen))
            let rel = Int(ffiPandocInlineStart(src: suffix, kind: "mathBlock"))
            if rel < 0 { break }
            let at = cursor + rel
            guard at < end else { break }
            let fromAt = ns.substring(with: NSRange(location: at, length: end - at))
            guard let match: CoreDelimitedMatch = decode(ffiMatchMathBlockPrefixJson(src: fromAt)) else {
                cursor = at + 2
                continue
            }
            let matchRange = NSRange(location: at, length: (match.raw as NSString).length)
            let content = contentRange(of: match, in: matchRange)
                ?? NSRange(location: matchRange.location + 2, length: max(0, matchRange.length - 4))
            body(matchRange, content)
            cursor = at + max(matchRange.length, 1)
        }
    }

    // MARK: Private

    private static func decode<Match: Decodable>(_ json: String) -> Match? {
        guard !json.isEmpty, let data = json.data(using: .utf8) else { return nil }
        return try? JSONDecoder().decode(Match.self, from: data)
    }

    /// Shared cursor walk: find the next span start of `kind`, decode the prefix match there,
    /// hand it to `body`, then resume after the match (or one unit past a failed decode).
    private static func forEachMatch<Match: CoreRawMatch>(
        in ns: NSString,
        kind: String,
        matchJson: (String) -> String,
        body: (Match, NSRange) -> Void
    ) {
        var cursor = 0
        while cursor < ns.length {
            let suffix = ns.substring(from: cursor)
            let rel = Int(ffiPandocInlineStart(src: suffix, kind: kind))
            if rel < 0 { break }
            let at = cursor + rel
            guard at < ns.length else { break }
            let fromAt = ns.substring(from: at)
            guard let match: Match = decode(matchJson(fromAt)) else {
                cursor = at + 1
                continue
            }
            let matchRange = NSRange(location: at, length: (match.raw as NSString).length)
            body(match, matchRange)
            cursor = at + max(matchRange.length, 1)
        }
    }
}
