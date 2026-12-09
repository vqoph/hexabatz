import CoreGraphics
import Testing
import UIKit
@testable import Hexabatz

@Suite("UITextView chrome top inset")
struct EditorChromeTopInsetTests {
    @Test("increasing top inset preserves visible content point")
    @MainActor
    func increasingInsetCompensatesOffset() {
        let textView = MarkdownEditorTextView(frame: CGRect(x: 0, y: 0, width: 320, height: 480))
        textView.contentSize = CGSize(width: 320, height: 2000)
        textView.contentOffset = CGPoint(x: 0, y: 200)
        textView.contentInset = .zero

        textView.applyEditorChromeTopInset(100)

        #expect(textView.contentInset.top == 100)
        #expect(textView.contentOffset.y == 100)
        #expect(textView.chromeExclusionHeight == 0)
    }

    @Test("decreasing top inset preserves visible content point")
    @MainActor
    func decreasingInsetCompensatesOffset() {
        let textView = MarkdownEditorTextView(frame: CGRect(x: 0, y: 0, width: 320, height: 480))
        textView.contentSize = CGSize(width: 320, height: 2000)
        textView.contentInset.top = 100
        textView.chromeExclusionHeight = 100
        textView.contentOffset = CGPoint(x: 0, y: 100)

        textView.applyEditorChromeTopInset(0)

        #expect(textView.contentInset.top == 0)
        #expect(textView.contentOffset.y == 200)
        #expect(textView.chromeExclusionHeight == 0)
    }

    @Test("legacy exclusion band still declines hits when forced non-zero")
    @MainActor
    func exclusionBandDeclinesHitsWhenForced() {
        let textView = MarkdownEditorTextView(frame: CGRect(x: 0, y: 0, width: 320, height: 480))
        textView.chromeExclusionHeight = 80

        #expect(textView.point(inside: CGPoint(x: 10, y: 20), with: nil) == false)
        #expect(textView.point(inside: CGPoint(x: 10, y: 100), with: nil) == true)
    }

    @Test("zero exclusion leaves the top of the editor tappable")
    @MainActor
    func zeroExclusionAllowsTopHits() {
        let textView = MarkdownEditorTextView(frame: CGRect(x: 0, y: 0, width: 320, height: 480))
        textView.chromeExclusionHeight = 0

        #expect(textView.point(inside: CGPoint(x: 10, y: 4), with: nil) == true)
    }

    @Test("applyEditorChromeTopInset clears exclusion while keeping content inset")
    @MainActor
    func insetDoesNotInstallExclusion() {
        let textView = MarkdownEditorTextView(frame: CGRect(x: 0, y: 0, width: 320, height: 480))
        textView.chromeExclusionHeight = 96

        textView.applyEditorChromeTopInset(48)
        #expect(textView.contentInset.top == 48)
        #expect(textView.chromeExclusionHeight == 0)

        textView.applyEditorChromeTopInset(120)
        #expect(textView.contentInset.top == 120)
        #expect(textView.chromeExclusionHeight == 0)

        textView.applyEditorChromeTopInset(48)
        #expect(textView.contentInset.top == 48)
        #expect(textView.chromeExclusionHeight == 0)
    }

    @Test("first content line under chrome inset stays tappable without exclusion")
    @MainActor
    func firstLineUnderInsetIsTappableWithoutExclusion() {
        // Regression: coupling exclusion to contentInset.top rejected taps on the first
        // visual lines when a taller SwiftUI chrome contentShape also covered them
        // (keyboard caret still reached those lines — selection skips hit-testing).
        let textView = MarkdownEditorTextView(frame: CGRect(x: 0, y: 0, width: 320, height: 480))
        let chromeHeight: CGFloat = 96
        textView.applyEditorChromeTopInset(chromeHeight)

        #expect(textView.contentInset.top == chromeHeight)
        #expect(textView.chromeExclusionHeight == 0)
        #expect(
            EditorChromeHeightPolicy.hasDeadBand(
                chromeOverlayHeight: chromeHeight,
                exclusionHeight: textView.chromeExclusionHeight
            ) == false
        )
        // First visual line sits near y ≈ inset; must not be declined by the text view.
        #expect(textView.point(inside: CGPoint(x: 10, y: chromeHeight), with: nil) == true)
        #expect(textView.point(inside: CGPoint(x: 10, y: chromeHeight + 8), with: nil) == true)
        #expect(textView.point(inside: CGPoint(x: 10, y: chromeHeight - 1), with: nil) == true)
        #expect(textView.point(inside: CGPoint(x: 10, y: 4), with: nil) == true)
    }

    @Test("matching inset-sized exclusion is classified as a dead band risk")
    @MainActor
    func matchingExclusionIsDeadBandRisk() {
        // Coordinate-space trap: exclusion == inset looks "in sync" but still declines
        // y < inset while first visual lines live at that band when an overlay also claims it.
        #expect(
            EditorChromeHeightPolicy.hasDeadBand(chromeOverlayHeight: 96, exclusionHeight: 96)
        )
        #expect(
            EditorChromeHeightPolicy.hasDeadBand(chromeOverlayHeight: 96, exclusionHeight: 0)
                == false
        )
    }
}

@Suite("Editor chrome height policy")
struct EditorChromeHeightPolicyTests {
    @Test("positive geometry updates replace the current height")
    func acceptsPositiveMeasurement() {
        #expect(
            EditorChromeHeightPolicy.shouldAcceptMeasurement(52, replacing: 48)
        )
        #expect(
            EditorChromeHeightPolicy.shouldAcceptMeasurement(48, replacing: 0)
        )
    }

    @Test("zero or near-equal geometry must not clear a good height")
    func rejectsZeroAndNoopMeasurements() {
        // Regression: collapsing to 0 then ignoring a non-firing remasure left text
        // under the visible nav (screenshot: first line clipped by chrome).
        #expect(
            EditorChromeHeightPolicy.shouldAcceptMeasurement(0, replacing: 48) == false
        )
        #expect(
            EditorChromeHeightPolicy.shouldAcceptMeasurement(48.2, replacing: 48) == false
        )
        #expect(
            EditorChromeHeightPolicy.shouldAcceptMeasurement(-1, replacing: 48) == false
        )
    }

    @Test("full-bleed geometry must not become chrome inset height")
    func rejectsImplausiblyTallMeasurements() {
        // Regression: GeometryReader / ZStack expansion reported ~viewport height.
        #expect(
            EditorChromeHeightPolicy.shouldAcceptMeasurement(800, replacing: 48) == false
        )
        #expect(
            EditorChromeHeightPolicy.shouldAcceptMeasurement(
                EditorChromeHeightPolicy.maxPlausibleChromeHeight + 1,
                replacing: 96
            ) == false
        )
        #expect(
            EditorChromeHeightPolicy.shouldAcceptMeasurement(
                EditorChromeHeightPolicy.maxPlausibleChromeHeight,
                replacing: 96
            )
        )
    }

    @Test("top inset matches measured height only while nav is visible")
    func topInsetTracksVisibility() {
        #expect(
            EditorChromeHeightPolicy.topInset(measuredHeight: 96, isNavVisible: true) == 96
        )
        #expect(
            EditorChromeHeightPolicy.topInset(measuredHeight: 96, isNavVisible: false) == 0
        )
        #expect(
            EditorChromeHeightPolicy.topInset(measuredHeight: 0, isNavVisible: true) == 0
        )
    }

    @Test("estimated nav height is positive so first paint is not under chrome")
    func estimatedNavHeightIsUsableSeed() {
        #expect(EditorChromeHeightPolicy.estimatedNavHeight > 0)
        #expect(
            EditorChromeHeightPolicy.topInset(
                measuredHeight: EditorChromeHeightPolicy.estimatedNavHeight,
                isNavVisible: true
            ) == EditorChromeHeightPolicy.estimatedNavHeight
        )
    }

    @Test("any positive exclusion is a dead-band risk")
    func deadBandInvariant() {
        #expect(
            EditorChromeHeightPolicy.hasDeadBand(chromeOverlayHeight: 96, exclusionHeight: 96)
        )
        #expect(
            EditorChromeHeightPolicy.hasDeadBand(chromeOverlayHeight: 48, exclusionHeight: 120)
        )
        #expect(
            EditorChromeHeightPolicy.hasDeadBand(chromeOverlayHeight: 96, exclusionHeight: 0)
                == false
        )
        #expect(
            EditorChromeHeightPolicy.textViewHandlesTap(pointY: 96, exclusionHeight: 96)
        )
        #expect(
            EditorChromeHeightPolicy.textViewHandlesTap(pointY: 95.5, exclusionHeight: 96)
                == false
        )
        #expect(
            EditorChromeHeightPolicy.textViewHandlesTap(pointY: 4, exclusionHeight: 0)
        )
    }
}
