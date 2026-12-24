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
                CircledButton(title: JournalCopy.signInApple, theme: session.theme) {
                    Task { await session.signInWithApple() }
                }
                CircledButton(title: JournalCopy.signInGoogle, theme: session.theme) {
                    Task { await session.signInWithGoogle() }
                }
            }
            Spacer()
        }
    }
}
