import Foundation
import Testing
@testable import Hexabatz

@Suite("DestinationCorePagination")
struct DestinationCorePaginationTests {
    @Test("Pocket + literata yields at least one page for short markdown")
    func shortDocumentPaginate() throws {
        let result = try #require(
            DestinationCorePagination.paginate(
                markdown: "Hello world.\n\nSecond paragraph.",
                pageLayout: DocumentPageLayout(preset: .pocket),
                typography: .literata
            )
        )
        #expect(result.pageCount == result.breaks.count + 1)
        #expect(result.pageCount >= 1)
    }

    @Test("Long prose produces multiple pocket pages (parity smoke)")
    func longProseMultiplePages() throws {
        let paragraph = String(repeating: "Lorem ipsum dolor sit amet, consectetur adipiscing elit. ", count: 40)
        let body = Array(repeating: paragraph, count: 30).joined(separator: "\n\n")
        let result = try #require(
            DestinationCorePagination.paginate(
                markdown: body,
                pageLayout: DocumentPageLayout(preset: .pocket),
                typography: .literata
            )
        )
        #expect(result.pageCount > 1)
        #expect(result.pageCount == result.breaks.count + 1)
    }
}
