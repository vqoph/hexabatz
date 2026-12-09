import Foundation
import Testing
@testable import Hexabatz

@Suite("FontAdvanceMetricsLoader")
struct FontAdvanceMetricsLoaderTests {
    @Test("Bundled metrics JSON exists for every DocumentTypography id")
    func metricsPresentForAllFamilies() {
        for family in DocumentTypography.allCases {
            let json = FontAdvanceMetricsLoader.jsonString(for: family)
            #expect(json != nil, "missing metrics for \(family.rawValue)")
            #expect(json?.contains("\"id\"") == true)
            #expect(json?.contains(family.rawValue) == true)
        }
    }
}
