import Shared
import SwiftUI

struct CoverNotePage: View {
    @EnvironmentObject private var session: JournalSession
    @FocusState private var focus: CoverFieldKind?
    let paperWidth: CGFloat

    var body: some View {
        let box = coverBox(CoverLayoutKt.COVER_NOTE, paperWidth: paperWidth)
        VStack(alignment: .leading, spacing: length(CoverLayoutKt.COVER_NOTE_GAP)) {
            CoverHandLabel(
                text: CoverCopy.title(session.cover.step),
                size: length(CoverLayoutKt.COVER_HEADING_FONT),
                color: JournalLook.cleanWhite.ink
            )
            .accessibilityAddTraits(.isHeader)
            if let note = CoverCopy.note(session.cover.step, email: session.email) {
                CoverHandNote(text: note, color: JournalLook.cleanWhite.ink, paperWidth: paperWidth)
            }
            field
            submitButton
            if let notice = session.cover.notice {
                CoverNoticeText(notice: notice, paperWidth: paperWidth)
            }
            CoverInkLink(title: CoverCopy.backToSignIn, theme: .cleanWhite, paperWidth: paperWidth) {
                session.turnCover(to: .signIn)
            }
        }
        .frame(width: box.width, alignment: .topLeading)
        .padding(.leading, box.minX)
        .padding(.top, box.minY)
    }

    @ViewBuilder
    private var field: some View {
        if session.cover.step == CoverStep.forgotPassword {
            inkField(placeholder: JournalCopy.email, text: $session.email, kind: .email)
        } else if session.choosingPassword {
            inkField(placeholder: CoverCopy.newPassword, text: $session.password, kind: .newPassword)
        }
    }

    private func inkField(placeholder: String, text: Binding<String>, kind: CoverFieldKind) -> some View {
        CoverInkField(
            placeholder: placeholder,
            text: text,
            theme: .cleanWhite,
            paperWidth: paperWidth,
            kind: kind,
            focus: $focus,
            onReturn: submit
        )
        .frame(height: length(CoverLayoutKt.COVER_EMAIL_HEIGHT))
    }

    private var submitButton: some View {
        CoverInkButton(
            title: CoverCopy.action(session.cover.step),
            theme: .cleanWhite,
            paperWidth: paperWidth,
            seed: CGFloat(CoverLayoutKt.COVER_ACTION_SEED),
            action: submit
        )
        .frame(width: length(CoverLayoutKt.COVER_GOOGLE_WIDTH), height: length(CoverLayoutKt.COVER_GOOGLE_HEIGHT))
        .id(coverSubmitMark)
    }

    private func length(_ drawingPx: Float) -> CGFloat {
        coverPaper(drawingPx, paperWidth: paperWidth)
    }

    private func submit() {
        focus = nil
        Task { await session.submitCover() }
    }
}
