import UIKit

/// Handles `note:` link taps in source mode and custom UITextItem actions for visual citations.
@MainActor
final class EditorNoteLinkInteraction {
    var onNoteLinkTap: ((String) -> Void)?

    func primaryAction(
        for textItem: UITextItem,
        defaultAction: UIAction
    ) -> UIAction? {
        guard let noteId = Self.noteLinkId(for: textItem) else { return defaultAction }
        return UIAction { [weak self] _ in
            self?.onNoteLinkTap?(noteId)
        }
    }

    func menuConfiguration(
        for textItem: UITextItem,
        defaultMenu: UIMenu
    ) -> UITextItem.MenuConfiguration? {
        if Self.noteLinkId(for: textItem) != nil { return nil }
        return UITextItem.MenuConfiguration(menu: defaultMenu)
    }

    /// Resolves a source-mode note citation at `point`, if any.
    func noteLinkId(at point: CGPoint, in textView: UITextView, mode: EditorMode) -> String? {
        guard onNoteLinkTap != nil, mode == .source else { return nil }
        textView.syncViewportLayoutForHitTesting()
        guard let position = textView.closestPosition(to: point) else { return nil }
        let index = textView.offset(from: textView.beginningOfDocument, to: position)
        let text = textView.text ?? ""
        guard let noteId = ParseNoteLinks.noteId(at: index, in: text),
              !noteId.isEmpty
        else { return nil }
        return noteId
    }

    static func noteLinkId(for textItem: UITextItem) -> String? {
        guard case .link(let url) = textItem.content, url.scheme == "note" else {
            return nil
        }
        let identifier = noteId(from: url)
        return identifier.isEmpty ? nil : identifier
    }

    private static func noteId(from url: URL) -> String {
        if let host = url.host, !host.isEmpty { return host }
        let raw = url.absoluteString
        if raw.hasPrefix("note:") {
            return String(raw.dropFirst("note:".count))
        }
        return url.path.trimmingCharacters(in: CharacterSet(charactersIn: "/"))
    }
}
