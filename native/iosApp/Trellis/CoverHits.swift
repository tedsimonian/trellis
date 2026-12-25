import Shared
import SwiftUI

struct CoverHitLayer: View {
    @EnvironmentObject private var session: JournalSession
    let paperWidth: CGFloat

    var body: some View {
        let google = coverBox(CoverLayoutKt.COVER_GOOGLE, paperWidth: paperWidth)
        let email = coverBox(CoverLayoutKt.COVER_EMAIL, paperWidth: paperWidth)
        let password = coverBox(CoverLayoutKt.COVER_PASSWORD, paperWidth: paperWidth)
        let action = coverBox(actionBox, paperWidth: paperWidth)
        let link = coverBox(linkBox, paperWidth: paperWidth)
        ZStack(alignment: .topLeading) {
            coverHitButton(label: JournalCopy.signInGoogle, box: google) {
                session.signInWithGoogle()
            }
            coverHitField(label: JournalCopy.email, text: $session.email, box: email, secret: false)
            coverHitField(label: JournalCopy.password, text: $session.password, box: password, secret: true)
            coverHitButton(label: actionTitle, box: action) {
                Task { await submit() }
            }
            coverHitButton(label: accountLinkTitle, box: link, action: toggleAccountMode)
        }
    }

    private var actionBox: CoverBox {
        session.creatingAccount ? CoverLayoutKt.COVER_CREATE : CoverLayoutKt.COVER_SIGN_IN
    }

    private var linkBox: CoverBox {
        session.creatingAccount ? CoverLayoutKt.COVER_CREATE_LINK : CoverLayoutKt.COVER_SIGN_IN_LINK
    }

    private var actionTitle: String {
        session.creatingAccount ? JournalCopy.createAccount : JournalCopy.signIn
    }

    private var accountLinkTitle: String {
        session.creatingAccount ? JournalCopy.alreadyHaveAccount : JournalCopy.noAccountYet
    }

    private func coverHitButton(label: String, box: CGRect, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Color.clear
                .frame(width: box.width, height: box.height)
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(label)
        .offset(x: box.minX, y: box.minY)
    }

    private func coverHitField(
        label: String,
        text: Binding<String>,
        box: CGRect,
        secret: Bool
    ) -> some View {
        Group {
            if secret {
                SecureField("", text: text)
            } else {
                TextField("", text: text)
                    .textInputAutocapitalization(.never)
                    .keyboardType(.emailAddress)
                    .autocorrectionDisabled()
            }
        }
        .foregroundStyle(.clear)
        .frame(width: box.width, height: box.height)
        .accessibilityLabel(label)
        .offset(x: box.minX, y: box.minY)
    }

    private func toggleAccountMode() {
        if session.creatingAccount {
            session.showSignIn()
        } else {
            session.showCreateAccount()
        }
    }

    private func submit() async {
        if session.creatingAccount {
            await session.createEmailAccount()
        } else {
            await session.signInWithEmail()
        }
    }
}
