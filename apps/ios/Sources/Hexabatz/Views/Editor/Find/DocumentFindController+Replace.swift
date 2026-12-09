import Foundation
import Observation

extension DocumentFindController {
    func replaceCurrent(isReadOnly: Bool) {
        guard isSearchComplete, !isReadOnly, !matches.isEmpty, DocumentFindModels.isFindQueryActionable(query) else { return }
        let source = replaceScanSource()
        let next = HexabatzCoreBridge.replaceVisibleMatch(
            markdown: source.markdown,
            matchIndex: activeIndex,
            query: query,
            replacement: replacement,
            caseSensitive: caseSensitive
        )
        onApplyMarkdown?(next)
        refreshAfterReplace()
    }

    func replaceAll(isReadOnly: Bool) {
        guard isSearchComplete, !isReadOnly, !matches.isEmpty, DocumentFindModels.isFindQueryActionable(query) else { return }
        let source = replaceScanSource()
        let next = HexabatzCoreBridge.replaceAllVisibleMatches(
            markdown: source.markdown,
            query: query,
            replacement: replacement,
            caseSensitive: caseSensitive
        )
        onApplyMarkdown?(next)
        refreshAfterReplace()
    }

    /// Matches are absolute once search is complete — always replace against the full document.
    private func replaceScanSource() -> DocumentFindScanSource {
        .fullDocument(fullMarkdownProvider())
    }

    private func refreshAfterReplace() {
        // Restart dual-phase; replace stays gated until the new generation completes.
        refreshMatches()
    }
}
