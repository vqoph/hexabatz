import SwiftUI

struct DocumentFindBar: View {
    @Bindable var controller: DocumentFindController
    var colors: AppTheme.Palette
    var isReadOnly: Bool

    var body: some View {
        VStack(spacing: Spacing.sm) {
            HStack(spacing: Spacing.sm) {
                if !isReadOnly {
                    Button {
                        controller.setShowReplace(!controller.showReplace)
                    } label: {
                        AppIcon(
                            name: controller.showReplace ? .chevronDown : .chevronRight,
                            size: 16
                        )
                    }
                    .accessibilityLabel(controller.showReplace ? "Hide replace" : "Show replace")
                    .accessibilityAddTraits(.isButton)
                }
                AppIcon(name: .search, size: 16)
                    .foregroundStyle(colors.textMuted)
                TextField("Find in document", text: $controller.query)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
                    .foregroundStyle(colors.textPrimary)
                    .onChange(of: controller.query) { _, _ in
                        controller.scheduleRefreshMatches()
                    }
                if controller.isSearching {
                    ProgressView()
                        .controlSize(.regular)
                        .accessibilityLabel(phaseAccessibilityLabel)
                }
                Text(matchLabel)
                    .font(.caption.weight(controller.isSearching ? .semibold : .regular))
                    .foregroundStyle(
                        controller.isSearching ? colors.textPrimary : colors.textSecondary
                    )
                    .frame(minWidth: 88, alignment: .trailing)
                Button(action: controller.goToPrevious) {
                    AppIcon(name: .chevronUp, size: 16)
                }
                .disabled(navDisabled)
                Button(action: controller.goToNext) {
                    AppIcon(name: .chevronDown, size: 16)
                }
                .disabled(navDisabled)
                Toggle("Aa", isOn: $controller.caseSensitive)
                    .toggleStyle(.button)
                    .font(.caption.weight(.semibold))
                    .onChange(of: controller.caseSensitive) { _, _ in
                        controller.scheduleRefreshMatches()
                    }
                Button(action: controller.closeFind) {
                    AppIcon(name: .x, size: 16)
                }
            }
            .padding(.horizontal, Spacing.md)
            .padding(.vertical, Spacing.sm)

            if controller.showReplace {
                HStack(spacing: Spacing.sm) {
                    TextField("Replace with", text: $controller.replacement)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                        .foregroundStyle(colors.textPrimary)
                    Button("Replace") {
                        controller.replaceCurrent(isReadOnly: isReadOnly)
                    }
                    .disabled(replaceDisabled)
                    Button("All") {
                        controller.replaceAll(isReadOnly: isReadOnly)
                    }
                    .disabled(replaceDisabled)
                }
                .padding(.horizontal, Spacing.md)
                .padding(.bottom, Spacing.sm)
            }
        }
        .background(colors.chromeSurface)
        .contentShape(Rectangle())
        .overlay(alignment: .bottom) {
            Rectangle()
                .fill(colors.border)
                .frame(height: 1)
        }
    }

    /// Navigate as soon as any matches are accumulated (including during full progressive).
    private var navDisabled: Bool {
        controller.matches.isEmpty
    }

    /// Replace only when the dual-phase search for this generation is fully done.
    private var replaceDisabled: Bool {
        isReadOnly
            || controller.matches.isEmpty
            || !controller.isSearchComplete
            || !DocumentFindModels.isFindQueryActionable(controller.query)
    }

    private var phaseLabel: String {
        switch controller.scanScope {
        case .mounted:
            return "Search visible"
        case .full, .fullProgressive:
            return "Search full"
        }
    }

    private var phaseAccessibilityLabel: String {
        phaseLabel
    }

    private var matchLabel: String {
        if controller.isSearching || !controller.isSearchComplete {
            if controller.matches.isEmpty {
                return phaseLabel
            }
            return "\(phaseLabel) · \(DocumentFindModels.formatMatchTotal(controller.matches.count))"
        }
        if controller.matches.isEmpty {
            guard DocumentFindModels.isFindQueryActionable(controller.query) else { return "" }
            return "No matches"
        }
        let total = DocumentFindModels.formatMatchTotal(controller.matches.count)
        return "\(controller.activeIndex + 1) of \(total)"
    }
}
