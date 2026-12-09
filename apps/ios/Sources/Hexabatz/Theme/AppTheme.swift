import SwiftUI
import UIKit

enum AppTheme {
    struct Palette {
        let background: Color
        let surface: Color
        let surfaceElevated: Color
        /// Opaque bars for editor nav / format chrome (must not be translucent).
        let chromeSurface: Color
        let border: Color
        let borderStrong: Color
        let borderSubtle: Color
        let textPrimary: Color
        let textSecondary: Color
        let textMuted: Color
        let accent: Color
        /// Text / icon accent — web `text-accent-text`.
        let accentText: Color
        let accentSoft: Color
        let error: Color
        let errorHover: Color
        let success: Color
        let warning: Color
        let iconMuted: Color
        /// Codex waterfall post-it paper — web `codex-post-it.css`.
        let codexPostItBackground: Color
        let codexPostItBorder: Color
    }

    /// Matches web light theme: gray-50 page canvas, white surface, indigo-600 accent.
    /// See `apps/web/app/globals.css` semantic tokens.
    static let light = Palette(
        background: Color(hex: 0xf9fafb),       // gray-50 — page gradient start
        surface: Color(hex: 0xffffff),          // --surface ≈ white/92%
        surfaceElevated: Color(hex: 0xf9fafb),  // gray-50 — card preview / hover
        chromeSurface: Color(hex: 0xffffff),    // solid editor chrome
        border: Color(hex: 0xe5e7eb),           // --border-default
        borderStrong: Color(hex: 0xd1d5db),     // --border-strong
        borderSubtle: Color(hex: 0xf3f4f6),     // --border-subtle
        textPrimary: Color(hex: 0x111827),      // --text-primary
        textSecondary: Color(hex: 0x4b5563),    // --text-secondary
        textMuted: Color(hex: 0x9ca3af),        // --text-muted
        accent: Color(hex: 0x4f46e5),           // --accent
        accentText: Color(hex: 0x4f46e5),       // --accent-text
        accentSoft: Color(hex: 0xeef2ff),       // --accent-soft
        error: Color(hex: 0xdc2626),            // --danger
        errorHover: Color(hex: 0xb91c1c),       // --danger-hover
        success: Color(hex: 0x16a34a),          // --success
        warning: Color(hex: 0xd97706),          // --warning
        iconMuted: Color(hex: 0x6b7280),        // --icon-muted
        codexPostItBackground: CodexCardColors.background(for: .yellow, scheme: .light),
        codexPostItBorder: CodexCardColors.border(for: .yellow, scheme: .light).opacity(0.55)
    )

    /// Matches web dark theme: gray-950 canvas, translucent surface, indigo-500 accent.
    static let dark = Palette(
        background: Color(hex: 0x030712),                      // gray-950 — page gradient start
        surface: Color(hex: 0xffffff, opacity: 0.06),          // --surface glass
        surfaceElevated: Color(hex: 0x1f2937, opacity: 0.6),   // gray-800/60 — card preview
        chromeSurface: Color(hex: 0x1f2937),                   // opaque gray-800 — editor chrome
        border: Color(hex: 0x374151),                          // --border-default
        borderStrong: Color(hex: 0x4b5563),                    // --border-strong
        borderSubtle: Color(hex: 0x1f2937),                    // --border-subtle
        textPrimary: Color(hex: 0xf3f4f6),                     // --text-primary
        textSecondary: Color(hex: 0x9ca3af),                   // --text-secondary
        textMuted: Color(hex: 0x9ca3af),                       // --text-muted
        accent: Color(hex: 0x6366f1),                          // --accent
        accentText: Color(hex: 0x818cf8),                      // --accent-text
        accentSoft: Color(hex: 0x1e1b4b, opacity: 0.5),        // --accent-soft
        error: Color(hex: 0xf87171),                           // --danger
        errorHover: Color(hex: 0xef4444),                      // --danger-hover
        success: Color(hex: 0x22c55e),                         // --success
        warning: Color(hex: 0xf59e0b),                         // --warning
        iconMuted: Color(hex: 0x9ca3af),                       // --icon-muted
        codexPostItBackground: CodexCardColors.background(for: .yellow, scheme: .dark),
        codexPostItBorder: CodexCardColors.border(for: .yellow, scheme: .dark).opacity(0.55)
    )

    static func palette(for scheme: ColorScheme) -> Palette {
        scheme == .dark ? dark : light
    }
}

extension Color {
    init(hex: UInt32, opacity: Double = 1) {
        self.init(
            .sRGB,
            red: Double((hex >> 16) & 0xff) / 255,
            green: Double((hex >> 8) & 0xff) / 255,
            blue: Double(hex & 0xff) / 255,
            opacity: opacity
        )
    }
}

extension UIColor {
    convenience init(hex: UInt32, alpha: CGFloat = 1) {
        self.init(
            red: CGFloat((hex >> 16) & 0xff) / 255,
            green: CGFloat((hex >> 8) & 0xff) / 255,
            blue: CGFloat(hex & 0xff) / 255,
            alpha: alpha
        )
    }
}

extension AppTheme.Palette {
    var textPrimaryUIColor: UIColor {
        // Matches light `#111827` / dark `#f3f4f6`
        UIColor { traits in
            traits.userInterfaceStyle == .dark
                ? UIColor(hex: 0xf3f4f6)
                : UIColor(hex: 0x111827)
        }
    }

    /// Editor canvas — web `--editor-bg` (`#fefefe` / `#0f172a`).
    var surfaceUIColor: UIColor {
        UIColor { traits in
            traits.userInterfaceStyle == .dark
                ? UIColor(hex: 0x0f172a)
                : UIColor(hex: 0xfefefe)
        }
    }

    var accentUIColor: UIColor {
        UIColor { traits in
            traits.userInterfaceStyle == .dark
                ? UIColor(hex: 0x6366f1)
                : UIColor(hex: 0x4f46e5)
        }
    }
}

enum Spacing {
    static let xs: CGFloat = 4
    static let sm: CGFloat = 8
    static let md: CGFloat = 12
    static let lg: CGFloat = 16
    static let xl: CGFloat = 24
}

enum Radius {
    static let sm: CGFloat = 6
    static let md: CGFloat = 10
    static let lg: CGFloat = 16
    static let xl: CGFloat = 24
    static let pill: CGFloat = 28
}
