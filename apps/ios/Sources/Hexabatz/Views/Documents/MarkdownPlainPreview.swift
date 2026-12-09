import Foundation
import HexabatzCore

/// Plain-text preview via hexabatz-core.
/// `collapseWhitespace: false` maps to `keepNewlines: true` (iOS card chrome).
enum MarkdownPlainPreview {
    static func toPlainPreview(_ markdown: String, collapseWhitespace: Bool = true) -> String {
        ffiToPlainPreview(
            markdown: markdown,
            keepNewlines: collapseWhitespace ? nil : true
        )
    }
}
