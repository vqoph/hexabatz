import Foundation

/// Loads committed font-advance metrics JSON from the app bundle
/// (`Resources/Metrics/<typography-id>.json`), mirroring web/API loaders that
/// read `packages/shared-assets/metrics/<id>.json`.
enum FontAdvanceMetricsLoader {
    /// UTF-8 JSON string for core `ffiMeasureMarkdownPageBoxesJson`, or `nil`
    /// if the resource is missing.
    static func jsonString(for typography: DocumentTypography) -> String? {
        let id = typography.rawValue
        let url =
            Bundle.module.url(forResource: id, withExtension: "json", subdirectory: "Metrics")
            ?? Bundle.module.url(forResource: id, withExtension: "json")
        guard let url else {
            print("FontAdvanceMetricsLoader: missing metrics resource \(id).json")
            return nil
        }
        guard let data = try? Data(contentsOf: url),
              let string = String(data: data, encoding: .utf8),
              !string.isEmpty
        else {
            print("FontAdvanceMetricsLoader: failed to read \(id).json")
            return nil
        }
        return string
    }
}
