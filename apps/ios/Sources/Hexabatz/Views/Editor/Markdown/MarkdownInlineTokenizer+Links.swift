import Foundation

// Links and note links (`[label](url)` / `[N](note:id)`), part of the inline pass.
extension InlineScan {
    mutating func applyLinks(pattern: NSRegularExpression) {
        for match in pattern.matches(in: line, options: [], range: full) {
            guard match.numberOfRanges > 2 else { continue }
            let matchRange = match.range(at: 0)
            guard !isClaimed(matchRange) else { continue }
            let label = match.range(at: 1)
            let url = ns.substring(with: match.range(at: 2))
            claim(matchRange)

            if url.hasPrefix("note:") {
                // An empty note id claims the range but emits no token.
                appendNoteLink(
                    noteId: String(url.dropFirst("note:".count)),
                    matchRange: matchRange,
                    label: label
                )
                continue
            }

            append(
                .link,
                range: matchRange,
                markers: matchRange.markerSlices(around: label),
                content: label
            )
        }
    }

    private mutating func appendNoteLink(noteId: String, matchRange: NSRange, label: NSRange) {
        guard !noteId.isEmpty else { return }
        let urlStart = label.location + label.length + 1
        let urlMarker = NSRange(
            location: urlStart,
            length: (matchRange.location + matchRange.length) - urlStart
        )

        if noteCitationStyle == .parentheses {
            // `(` + label + `)` stay visible-but-collapsed as markers; only the label is content.
            let outerOpen = NSRange(location: matchRange.location, length: 1)
            let outerClose = NSRange(location: label.location + label.length, length: 1)
            append(
                .noteLink(noteId: noteId),
                range: matchRange,
                markers: [outerOpen, outerClose, urlMarker],
                content: label
            )
            return
        }

        // Default style: `[label]` is the visible content, only `(note:id)` is collapsed.
        let visibleEnd = label.location + label.length + 1
        append(
            .noteLink(noteId: noteId),
            range: matchRange,
            markers: [urlMarker],
            content: NSRange(location: matchRange.location, length: visibleEnd - matchRange.location)
        )
    }
}
