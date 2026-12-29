import Shared
import SwiftUI

struct CoverSignInPage: View {
    @EnvironmentObject private var session: JournalSession
    @FocusState private var focus: CoverFieldKind?
    let paperWidth: CGFloat

    var body: some View {
        ZStack(alignment: .topLeading) {
            google
            if session.offersEmail {
                divider
                emailGroup
                accountLink
                if !session.creatingAccount {
                    forgotLink
                }
            }
            if let notice = session.cover.notice {
                CoverNoticeText(notice: notice, paperWidth: paperWidth)
                    .placed(in: box(CoverLayoutKt.coverNoticeBox(above: lowestMark)), alignment: .topLeading)
            }
        }
    }

    private var google: some View {
        CoverInkButton(
            title: JournalCopy.signInGoogle,
            theme: .cleanWhite,
            paperWidth: paperWidth,
            seed: CGFloat(CoverLayoutKt.COVER_GOOGLE_SEED)
        ) {
            session.signInWithGoogle()
        }
        .placed(in: box(CoverLayoutKt.COVER_GOOGLE))
    }

    private var divider: some View {
        CoverOrDivider(theme: .cleanWhite, paperWidth: paperWidth)
            .placed(in: box(CoverLayoutKt.COVER_DIVIDER))
    }

    private var emailGroup: some View {
        ZStack(alignment: .topLeading) {
            CoverStrokeRoundRect(
                cornerRadius: coverPaper(CoverLayoutKt.COVER_GROUP_CORNER, paperWidth: paperWidth),
                seed: CGFloat(CoverLayoutKt.COVER_GROUP_SEED),
                paperWidth: paperWidth
            )
            .stroke(JournalLook.cleanWhite.leaf, style: coverStrokeStyle(paperWidth: paperWidth))
            .placed(in: box(CoverLayoutKt.COVER_GROUP))
            emailField.placed(in: box(CoverLayoutKt.COVER_EMAIL))
            passwordField.placed(in: box(CoverLayoutKt.COVER_PASSWORD))
            submitButton
            submitMark
        }
    }

    private var emailField: some View {
        CoverInkField(
            placeholder: JournalCopy.email,
            text: $session.email,
            theme: .cleanWhite,
            paperWidth: paperWidth,
            kind: .email,
            focus: $focus,
            onReturn: { focus = passwordKind }
        )
    }

    private var passwordField: some View {
        CoverInkField(
            placeholder: JournalCopy.password,
            text: $session.password,
            theme: .cleanWhite,
            paperWidth: paperWidth,
            kind: passwordKind,
            focus: $focus,
            onReturn: submit
        )
    }

    private var submitButton: some View {
        CoverInkButton(
            title: CoverCopy.action(session.cover.step),
            theme: .cleanWhite,
            paperWidth: paperWidth,
            seed: CGFloat(CoverLayoutKt.COVER_ACTION_SEED),
            action: submit
        )
        .placed(in: box(submitBox))
    }

    /**
     Marks the foot of the email group for scrolling. It uses padding, because an offset view keeps
     the scroll position of the place it was moved from.
     */
    private var submitMark: some View {
        Color.clear
            .frame(width: 1, height: 1)
            .id(coverSubmitMark)
            .padding(.top, box(CoverLayoutKt.COVER_GROUP).maxY)
            .accessibilityHidden(true)
    }

    private var accountLink: some View {
        CoverInkLink(
            title: session.creatingAccount ? JournalCopy.alreadyHaveAccount : JournalCopy.noAccountYet,
            theme: .cleanWhite,
            paperWidth: paperWidth
        ) {
            session.turnCover(to: session.creatingAccount ? .signin : .createaccount)
        }
        .placed(in: linkRow, alignment: .topLeading)
    }

    private var forgotLink: some View {
        CoverInkLink(title: CoverCopy.forgotPassword, theme: .cleanWhite, paperWidth: paperWidth) {
            session.turnCover(to: .forgotpassword)
        }
        .placed(in: box(CoverLayoutKt.COVER_FORGOT), alignment: .topTrailing)
    }

    private var passwordKind: CoverFieldKind {
        session.creatingAccount ? .newPassword : .password
    }

    private var submitBox: CoverBox {
        session.creatingAccount ? CoverLayoutKt.COVER_CREATE : CoverLayoutKt.COVER_SIGN_IN
    }

    private var linkRow: CGRect {
        let link = box(session.creatingAccount ? CoverLayoutKt.COVER_CREATE_LINK : CoverLayoutKt.COVER_SIGN_IN_LINK)
        let forgot = box(CoverLayoutKt.COVER_FORGOT)
        return CGRect(x: link.minX, y: forgot.minY, width: forgot.minX - link.minX, height: forgot.height)
    }

    private var lowestMark: CoverBox {
        session.offersEmail ? CoverLayoutKt.COVER_SIGN_IN_UNDERLINE : CoverLayoutKt.COVER_GOOGLE
    }

    private func box(_ drawing: CoverBox) -> CGRect {
        coverBox(drawing, paperWidth: paperWidth)
    }

    private func submit() {
        focus = nil
        Task { await session.submitCover() }
    }
}

extension View {
    func placed(in box: CGRect, alignment: Alignment = .center) -> some View {
        frame(width: box.width, height: box.height, alignment: alignment)
            .offset(x: box.minX, y: box.minY)
    }
}
