import SwiftUI

struct CoverView: View {
    @EnvironmentObject private var session: JournalSession
    @State private var code = ""

    var body: some View {
        JournalScaffold(
            theme: session.theme,
            weather: nil,
            cornerLabel: "",
            showsLeaf: false,
            showsFoot: false
        ) {
            Spacer()
            Image("TrellisMark")
                .resizable()
                .scaledToFit()
                .frame(width: JournalMeasure.coverMark, height: JournalMeasure.coverMark)
                .accessibilityLabel(JournalCopy.productName)
            Text(JournalCopy.productName)
                .padding(.top, 12)
                .font(JournalFont.hand(JournalMeasure.handwrittenCover))
                .foregroundStyle(session.theme.ink)
            Text(JournalCopy.slogan)
                .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                .foregroundStyle(session.theme.ink)
                .padding(.top, 8)
                .padding(.bottom, 28)
            VStack(alignment: .leading, spacing: 14) {
                CircledButton(title: JournalCopy.signInGoogle, theme: session.theme) {
                    session.signInWithGoogle()
                }
                if session.needsCode {
                    coverCodeFields
                } else {
                    coverEmailFields
                }
                if session.signInFailed {
                    Text(JournalCopy.signInFailed)
                        .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                        .foregroundStyle(session.theme.muted)
                }
            }
            Spacer()
        }
    }

    @ViewBuilder
    private var coverEmailFields: some View {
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

    @ViewBuilder
    private var coverCodeFields: some View {
        TextField(JournalCopy.signInCode, text: $code)
            .font(JournalFont.hand(JournalMeasure.handwrittenBody))
            .textInputAutocapitalization(.never)
            .keyboardType(.numberPad)
        CircledButton(title: JournalCopy.signInVerify, theme: session.theme) {
            Task { await session.verifyClerkCode(code) }
        }
    }
}
