import SwiftUI

struct CoverView: View {
    @EnvironmentObject private var session: JournalSession

    var body: some View {
        JournalScaffold(
            theme: session.theme,
            weather: nil,
            cornerLabel: "",
            showsLeaf: false,
            showsFoot: false
        ) {
            Spacer()
            Text(JournalCopy.productName)
                .font(JournalFont.hand(JournalMeasure.handwrittenCover, bold: true))
                .foregroundStyle(session.theme.ink)
            Text(JournalCopy.slogan)
                .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                .foregroundStyle(session.theme.muted)
                .padding(.top, 8)
                .padding(.bottom, 28)
            VStack(alignment: .leading, spacing: 14) {
                TextField(JournalCopy.email, text: $session.email)
                    .textContentType(.username)
                    .keyboardType(.emailAddress)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
                    .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                    .foregroundStyle(session.theme.ink)
                    .overlay(alignment: .bottom) {
                        Rectangle().fill(session.theme.ink.opacity(0.4)).frame(height: 1)
                    }
                SecureField(JournalCopy.password, text: $session.password)
                    .textContentType(.password)
                    .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                    .foregroundStyle(session.theme.ink)
                    .overlay(alignment: .bottom) {
                        Rectangle().fill(session.theme.ink.opacity(0.4)).frame(height: 1)
                    }
                CircledButton(title: JournalCopy.signIn, theme: session.theme) {
                    Task { await session.signInWithEmail() }
                }
                CircledButton(title: JournalCopy.createAccount, theme: session.theme) {
                    Task { await session.createEmailAccount() }
                }
            }
            Spacer()
        }
    }
}
