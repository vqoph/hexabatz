import SwiftUI

struct RegisterView: View {
    @Environment(AuthStore.self) private var auth
    @Environment(\.colorScheme) private var colorScheme
    @Environment(\.dismiss) private var dismiss

    @State private var name = ""
    @State private var email = ""
    @State private var password = ""
    @State private var isLoading = false
    @State private var errorMessage: String?
    @State private var didRegisterPending = false

    private var colors: AppTheme.Palette { AppTheme.palette(for: colorScheme) }

    private var canSubmit: Bool {
        !email.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            && password.count >= 8
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: Spacing.xl) {
                VStack(alignment: .leading, spacing: Spacing.sm) {
                    Text("Create account")
                        .font(.largeTitle.weight(.bold))
                        .foregroundStyle(colors.textPrimary)
                    Text("A super admin must approve your account before you can sign in.")
                        .font(.body)
                        .foregroundStyle(colors.textSecondary)
                }
                .padding(.top, Spacing.xl)

                if didRegisterPending {
                    VStack(alignment: .leading, spacing: Spacing.md) {
                        Text("Registration submitted")
                            .font(.headline)
                            .foregroundStyle(colors.textPrimary)
                        Text("Your account is pending approval. You can sign in once a super admin accepts it.")
                            .font(.subheadline)
                            .foregroundStyle(colors.textSecondary)
                        MTButton(
                            title: "Back to sign in",
                            style: .primary,
                            colors: colors
                        ) {
                            dismiss()
                        }
                    }
                } else {
                    VStack(spacing: Spacing.lg) {
                        authField(
                            title: "Name (optional)",
                            text: $name,
                            contentType: .name,
                            autocapitalize: .words
                        )
                        authField(
                            title: "Email",
                            text: $email,
                            contentType: .emailAddress,
                            keyboard: .emailAddress
                        )
                        authField(
                            title: "Password",
                            text: $password,
                            contentType: .newPassword,
                            isSecure: true
                        )
                    }

                    if let errorMessage {
                        Text(errorMessage)
                            .font(.footnote)
                            .foregroundStyle(colors.error)
                    }

                    MTButton(
                        title: "Register",
                        style: .primary,
                        isLoading: isLoading,
                        isDisabled: !canSubmit,
                        colors: colors
                    ) {
                        Task { await submit() }
                    }

                    Button {
                        dismiss()
                    } label: {
                        Text("Already have an account? Sign in")
                            .font(.subheadline.weight(.medium))
                            .foregroundStyle(colors.accentText)
                            .frame(maxWidth: .infinity)
                    }
                    .disabled(isLoading)
                }
            }
            .padding(.horizontal, Spacing.xl)
            .padding(.bottom, Spacing.xl)
        }
        .background(colors.background.ignoresSafeArea())
        .navigationBarTitleDisplayMode(.inline)
    }

    @ViewBuilder
    private func authField(
        title: String,
        text: Binding<String>,
        contentType: UITextContentType?,
        keyboard: UIKeyboardType = .default,
        autocapitalize: TextInputAutocapitalization = .never,
        isSecure: Bool = false
    ) -> some View {
        VStack(alignment: .leading, spacing: Spacing.sm) {
            Text(title)
                .font(.subheadline.weight(.medium))
                .foregroundStyle(colors.textSecondary)
            Group {
                if isSecure {
                    SecureField(title, text: text)
                } else {
                    TextField(title, text: text)
                        .keyboardType(keyboard)
                        .textInputAutocapitalization(autocapitalize)
                        .autocorrectionDisabled()
                }
            }
            .textContentType(contentType)
            .padding(Spacing.md)
            .background(colors.surface)
            .clipShape(RoundedRectangle(cornerRadius: Radius.md, style: .continuous))
            .overlay {
                RoundedRectangle(cornerRadius: Radius.md, style: .continuous)
                    .stroke(colors.border, lineWidth: 1)
            }
            .foregroundStyle(colors.textPrimary)
        }
    }

    private func submit() async {
        errorMessage = nil
        isLoading = true
        defer { isLoading = false }
        let trimmedName = name.trimmingCharacters(in: .whitespacesAndNewlines)
        do {
            try await auth.register(
                email: email.trimmingCharacters(in: .whitespacesAndNewlines),
                password: password,
                name: trimmedName.isEmpty ? nil : trimmedName
            )
            didRegisterPending = true
        } catch {
            errorMessage = error.localizedDescription
        }
    }
}
