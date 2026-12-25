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
            CoverPage()
        }
    }
}

struct CoverPage: View {
    @EnvironmentObject private var session: JournalSession

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            CoverMasthead(theme: session.theme)
            CoverInkButton(title: JournalCopy.signInGoogle, theme: session.theme, seed: 1.4) {
                session.signInWithGoogle()
            }
            CoverOrDivider(theme: session.theme)
                .padding(.top, JournalMeasure.coverAfterGoogle)
                .padding(.bottom, JournalMeasure.coverAfterOr)
            CoverEmailGroup()
            CoverAccountLink(title: accountLinkTitle, theme: session.theme) {
                toggleAccountMode()
            }
            .padding(.top, JournalMeasure.coverLinkGap)
            if session.signInFailed {
                Text(JournalCopy.signInFailed)
                    .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                    .foregroundStyle(session.theme.muted)
                    .padding(.top, JournalMeasure.coverSloganGap)
            }
            Spacer()
        }
    }

    private var accountLinkTitle: String {
        session.creatingAccount ? JournalCopy.alreadyHaveAccount : JournalCopy.noAccountYet
    }

    private func toggleAccountMode() {
        if session.creatingAccount {
            session.showSignIn()
        } else {
            session.showCreateAccount()
        }
    }
}

struct CoverMasthead: View {
    let theme: JournalLook

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Spacer()
                .frame(height: JournalMeasure.coverTop)
            CoverOutlineLeaf(color: theme.leaf)
            Text(JournalCopy.productName)
                .padding(.top, JournalMeasure.coverTitleGap)
                .font(JournalFont.hand(JournalMeasure.handwrittenCover))
                .foregroundStyle(theme.leaf)
            Text(JournalCopy.slogan)
                .font(JournalFont.hand(JournalMeasure.handwrittenSlogan))
                .foregroundStyle(theme.leaf)
                .padding(.top, JournalMeasure.coverSloganGap)
                .padding(.bottom, JournalMeasure.coverAfterSlogan)
        }
    }
}

struct CoverEmailGroup: View {
    @EnvironmentObject private var session: JournalSession

    var body: some View {
        VStack(alignment: .leading, spacing: JournalMeasure.coverFieldGap) {
            CoverInkField(
                placeholder: JournalCopy.email,
                text: $session.email,
                theme: session.theme,
                seed: 2.2
            )
            CoverInkField(
                placeholder: JournalCopy.password,
                text: $session.password,
                theme: session.theme,
                secret: true,
                seed: 4.6
            )
            CoverInkButton(title: actionTitle, theme: session.theme, seed: 3.8) {
                Task { await submit() }
            }
        }
        .padding(JournalMeasure.coverGroupPadding)
        .overlay(groupStroke)
    }

    private var groupStroke: some View {
        HandDrawnRoundRect(
            cornerRadius: JournalMeasure.coverGroupCorner,
            seed: 5.3,
            amplitude: JournalMeasure.coverWobble
        )
        .stroke(
            session.theme.leaf,
            style: StrokeStyle(lineWidth: JournalMeasure.coverStroke, lineCap: .round)
        )
    }

    private var actionTitle: String {
        session.creatingAccount ? JournalCopy.createAccount : JournalCopy.signIn
    }

    private func submit() async {
        if session.creatingAccount {
            await session.createEmailAccount()
        } else {
            await session.signInWithEmail()
        }
    }
}
