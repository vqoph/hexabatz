import CoreGraphics

/// Pure rules for dual-mode editor chrome height → `contentInset.top`.
///
/// Hit-testing: the text view must **not** decline a top exclusion band equal to the
/// inset. First visual text lines sit at `y ≈ contentInset.top` in view coordinates; a
/// matching exclusion is harmless alone, but a SwiftUI chrome `contentShape` taller than
/// the painted bars + any non-zero exclusion recreates an untappable dead band (keyboard
/// caret still reaches those lines). Chrome bars own hit targets; inset only reserves
/// scroll space.
enum EditorChromeHeightPolicy {
    /// `EditorNavigationChrome`: 36pt controls + 6pt vertical padding each side.
    /// Seed for first paint only — replaced by the overlay's laid-out height.
    static let estimatedNavHeight: CGFloat = 48

    /// Find (with replace) + nav + format is still far below a full-screen mis-measure.
    /// GeometryReader / ZStack expansion historically reported ~viewport height; reject those.
    static let maxPlausibleChromeHeight: CGFloat = 280

    /// Ignore sub-point flicker from save-icon / opacity pulses while the keyboard is open.
    /// Real chrome changes (find bar, format toolbar) are tens of points.
    static let minDeltaWhileEditing: CGFloat = 4

    /// Whether a geometry sample may replace the stored chrome height.
    /// Non-positive and implausibly large samples are ignored so a transient 0 or a
    /// full-bleed layout pass cannot strand inset in a broken state.
    static func shouldAcceptMeasurement(
        _ measured: CGFloat,
        replacing current: CGFloat,
        isEditing: Bool = false
    ) -> Bool {
        guard measured > 0, measured <= maxPlausibleChromeHeight else { return false }
        let minDelta = isEditing ? minDeltaWhileEditing : 0.5
        return abs(measured - current) > minDelta
    }

    /// Top content inset while chrome is shown; 0 when reading-chrome is hidden.
    static func topInset(measuredHeight: CGFloat, isNavVisible: Bool) -> CGFloat {
        isNavVisible ? max(0, measuredHeight) : 0
    }

    /// True when the text view installs any top exclusion. Production keeps this at 0;
    /// a band equal to the chrome inset looks correct in isolation but recreates the
    /// first-lines dead zone when SwiftUI chrome also claims that region.
    static func hasDeadBand(chromeOverlayHeight: CGFloat, exclusionHeight: CGFloat) -> Bool {
        _ = chromeOverlayHeight
        return exclusionHeight > 0.5
    }

    /// Whether the text view should handle a tap at `pointY` (view coordinates).
    /// `exclusionHeight` must stay 0 in production; kept for regression tests.
    static func textViewHandlesTap(pointY: CGFloat, exclusionHeight: CGFloat) -> Bool {
        pointY >= exclusionHeight
    }
}
