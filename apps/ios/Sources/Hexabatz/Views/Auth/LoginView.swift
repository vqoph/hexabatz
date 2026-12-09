import SwiftUI

struct LoginView: View {
    @Environment(AuthStore.self) private var auth
    @Environment(\.colorScheme) private var colorScheme

    @State private var email = ""
    @State private var password = ""
    @State private var isLoading = false
    @State private var errorMessage: String?

    private var colors: AppTheme.Palette { AppTheme.palette(for: colorScheme) }

    private var canSubmit: Bool {
        !email.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            && !password.isEmpty
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: Spacing.xl) {
                VStack(alignment: .leading, spacing: Spacing.sm) {
                    Text("Hexabatz")
                        .font(.largeTitle.weight(.bold))
                        .foregroundStyle(colors.textPrimary)
                    Text("Sign in to continue writing.")
                        .font(.body)
                        .foregroundStyle(colors.textSecondary)
                }
                .padding(.top, Spacing.xl)

                VStack(spacing: Spacing.lg) {
                    authField(
                        title: "Email",
                        text: $email,
                        contentType: .emailAddress,
                        keyboard: .emailAddress
                    )
                    authField(
                        title: "Password",
                        text: $password,
                        contentType: .password,
                        isSecure: true
                    )
                }

                if let errorMessage {
                    Text(errorMessage)
                        .font(.footnote)
                        .foregroundStyle(colors.error)
                }

                MTButton(
                    title: "Sign in",
                    style: .primary,
                    isLoading: isLoading,
                    isDisabled: !canSubmit,
                    colors: colors
                ) {
                    Task { await submit() }
                }

                MTButton(
                    title: "Sign in as super admin",
                    style: .secondary,
                    isLoading: isLoading,
                    colors: colors
                ) {
                    email = Secrets.superAdminEmail
                    password = Secrets.superAdminPassword
                    Task { await submit() }
                }

                NavigationLink {
                    RegisterView()
                } label: {
                    Text("Create an account")
                        .font(.subheadline.weight(.medium))
                        .foregroundStyle(colors.accentText)
                        .frame(maxWidth: .infinity)
                }
                .disabled(isLoading)
            }
            .padding(.horizontal, Spacing.xl)
            .padding(.bottom, Spacing.xl)
        }
        .background(colors.background.ignoresSafeArea())
        .navigationBarTitleDisplayMode(.inline)
        .onAppear {
            if email.isEmpty {
                email = Secrets.superAdminEmail
            }
            if password.isEmpty {
                password = Secrets.superAdminPassword
            }
        }
    }

    @ViewBuilder
    private func authField(
        title: String,
        text: Binding<String>,
        contentType: UITextContentType?,
        keyboard: UIKeyboardType = .default,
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
                        .textInputAutocapitalization(.never)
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
        do {
            try await auth.login(
                email: email.trimmingCharacters(in: .whitespacesAndNewlines),
                password: password
            )
        } catch {
            errorMessage = error.localizedDescription
        }
    }
}
