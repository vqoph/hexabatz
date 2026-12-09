import Foundation

enum DocumentListFormatting {
    /// Matches web `formatUpdatedAt` (short month, day, year).
    static func formatUpdatedAt(_ date: Date) -> String {
        date.formatted(.dateTime.month(.abbreviated).day().year())
    }
}
