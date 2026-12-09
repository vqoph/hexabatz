import SwiftUI
import UIKit

/// Horizontal strip `[menu | content]`, both full screen height.
/// Closed = shifted left by `menuWidth`; open = offset 0.
/// Gesture chrome only — no domain-specific content.
///
/// Visual offset always follows `stripOffset + dragTranslation`. Burger taps animate
/// `isPresented` and `onChange` keeps `stripOffset` in the same transaction.
struct SlideoutContainer<Menu: View, Content: View>: View {
    @Binding var isPresented: Bool
    var menuWidth: CGFloat = 280
    /// Top band left clear so the editor burger / nav chrome is not covered by the
    /// edge-open drag strip (24pt wide only — must not become a full-width dead zone).
    var edgeOpenTopClearance: CGFloat = 120
    @ViewBuilder var menu: () -> Menu
    @ViewBuilder var content: () -> Content

    @State private var stripOffset: CGFloat = .nan
    /// Finger delta while dragging (`@State`, not `@GestureState`) so we can fold it
    /// into `stripOffset` before clearing — avoids a snap-back frame on release.
    @State private var dragTranslation: CGFloat = 0
    @State private var isDragging = false

    private let animation = Animation.easeInOut(duration: 0.22)

    var body: some View {
        GeometryReader { geo in
            let width = geo.size.width
            let height = geo.size.height
            let systemInsets = Self.systemSafeAreaInsets
            let closed = -menuWidth
            let open: CGFloat = 0
            let current = min(
                open,
                max(closed, resolvedStripOffset(closed: closed, open: open) + dragTranslation)
            )
            let progress = (current - closed) / menuWidth

            HStack(spacing: 0) {
                menu()
                    .environment(
                        \.slideoutSafeAreaInsets,
                        EdgeInsets(
                            top: systemInsets.top,
                            leading: 0,
                            bottom: systemInsets.bottom,
                            trailing: 0
                        )
                    )
                    .frame(width: menuWidth, height: height)
                    .clipped()
                    // simultaneous so vertical ScrollView in the menu still works
                    .simultaneousGesture(closeDrag(closed: closed, open: open, menuWidth: menuWidth))

                ZStack {
                    // Use allowsHitTesting — not .disabled — so sheets presented from
                    // content (e.g. DocumentNotePanel) stay interactive.
                    content()
                        .frame(width: width, height: height)
                        .allowsHitTesting(progress <= 0.5)

                    if progress > 0.5 {
                        Color.black.opacity(0.18)
                            .frame(width: width, height: height)
                            .contentShape(Rectangle())
                            .onTapGesture { close(closed: closed) }
                            .highPriorityGesture(
                                closeDrag(closed: closed, open: open, menuWidth: menuWidth)
                            )
                    }
                }
                .frame(width: width, height: height)
                .shadow(color: .black.opacity(0.35 * Double(progress)), radius: 10, x: -3, y: 0)
            }
            .frame(width: menuWidth + width, height: height, alignment: .leading)
            .offset(x: current)

            if progress < 0.02 {
                edgeOpenHitTarget(height: height)
            }
        }
        .ignoresSafeArea()
        .onAppear {
            if stripOffset.isNaN {
                stripOffset = isPresented ? 0 : -menuWidth
            }
        }
        .onChange(of: isPresented) { _, presented in
            // Burger / programmatic toggles — sync offset in the caller's animation.
            guard !isDragging else { return }
            dragTranslation = 0
            stripOffset = presented ? 0 : -menuWidth
        }
    }

    /// Leading-edge open strip below the nav chrome so the burger keeps receiving taps.
    ///
    /// Hit shape is only the 24×(height−clearance) strip — no full-bleed contentShape on
    /// the positioning frame (that would swallow taps on the document's first lines).
    private func edgeOpenHitTarget(height: CGFloat) -> some View {
        let clearance = min(edgeOpenTopClearance, max(0, height))
        let stripHeight = max(0, height - clearance)
        return Color.clear
            .frame(width: 24, height: stripHeight)
            .contentShape(Rectangle())
            .gesture(edgeOpenDrag(closed: -menuWidth, open: 0, menuWidth: menuWidth))
            .padding(.top, clearance)
            .frame(width: 24, height: height, alignment: .top)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    }

    private static var systemSafeAreaInsets: UIEdgeInsets {
        let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
        let window = scenes.flatMap(\.windows).first(where: \.isKeyWindow)
            ?? scenes.flatMap(\.windows).first
        return window?.safeAreaInsets ?? .zero
    }

    private func resolvedStripOffset(closed: CGFloat, open: CGFloat) -> CGFloat {
        if stripOffset.isNaN {
            return isPresented ? open : closed
        }
        return stripOffset
    }

    private func beginDrag(closed: CGFloat, open: CGFloat) {
        if !isDragging {
            stripOffset = resolvedStripOffset(closed: closed, open: open)
            dragTranslation = 0
        }
        isDragging = true
    }

    private func close(closed: CGFloat) {
        isDragging = false
        dragTranslation = 0
        withAnimation(animation) {
            stripOffset = closed
            isPresented = false
        }
    }

    private func closeDrag(closed: CGFloat, open: CGFloat, menuWidth: CGFloat) -> some Gesture {
        DragGesture(minimumDistance: 10, coordinateSpace: .local)
            .onChanged { value in
                guard abs(value.translation.width) > abs(value.translation.height) * 0.55 else { return }
                beginDrag(closed: closed, open: open)
                dragTranslation = min(0, value.translation.width)
            }
            .onEnded { value in
                finishDrag(
                    translation: min(0, value.translation.width),
                    predicted: value.predictedEndTranslation.width,
                    closed: closed,
                    open: open,
                    menuWidth: menuWidth
                )
            }
    }

    private func edgeOpenDrag(closed: CGFloat, open: CGFloat, menuWidth: CGFloat) -> some Gesture {
        DragGesture(minimumDistance: 8, coordinateSpace: .local)
            .onChanged { value in
                beginDrag(closed: closed, open: open)
                dragTranslation = max(0, value.translation.width)
            }
            .onEnded { value in
                finishDrag(
                    translation: max(0, value.translation.width),
                    predicted: value.predictedEndTranslation.width,
                    closed: closed,
                    open: open,
                    menuWidth: menuWidth
                )
            }
    }

    private func finishDrag(
        translation: CGFloat,
        predicted: CGFloat,
        closed: CGFloat,
        open: CGFloat,
        menuWidth: CGFloat
    ) {
        let base = resolvedStripOffset(closed: closed, open: open)
        // Fold finger delta into stripOffset before clearing — continuous path to settle.
        stripOffset = min(open, max(closed, base + translation))
        dragTranslation = 0
        isDragging = false

        let projected = base + predicted
        let shouldOpen = projected > closed + menuWidth * 0.45

        withAnimation(animation) {
            stripOffset = shouldOpen ? open : closed
            isPresented = shouldOpen
        }
    }
}

// MARK: - Safe area for slide-out menu content

private struct SlideoutSafeAreaInsetsKey: EnvironmentKey {
    static let defaultValue = EdgeInsets()
}

extension EnvironmentValues {
    /// Insets to apply inside slide-out menu content when the container ignores the safe area.
    var slideoutSafeAreaInsets: EdgeInsets {
        get { self[SlideoutSafeAreaInsetsKey.self] }
        set { self[SlideoutSafeAreaInsetsKey.self] = newValue }
    }
}
