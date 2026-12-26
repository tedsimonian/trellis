import Shared
import SwiftUI

struct CoverView: View {
    @EnvironmentObject private var session: JournalSession

    var body: some View {
        JournalScaffold(
            theme: .cleanWhite,
            weather: nil,
            cornerLabel: "",
            showsLeaf: false,
            showsFoot: false,
            padsContent: false,
            drawsOwnPaper: true
        ) {
            CoverPage()
        }
    }
}

struct CoverPage: View {
    @EnvironmentObject private var session: JournalSession
    @State private var code = ""

    var body: some View {
        GeometryReader { proxy in
            let paper = coverPaperSize(in: proxy.size)
            ZStack(alignment: .top) {
                Rectangle()
                    .fill(JournalLook.cleanWhite.paper)
                    .frame(width: paper.width, height: paper.height)
                coverContents(paperWidth: paper.width)
                    .frame(width: paper.width, height: paper.height, alignment: .topLeading)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
        }
    }

    private func coverContents(paperWidth: CGFloat) -> some View {
        ZStack(alignment: .topLeading) {
            coverMasthead(paperWidth: paperWidth)
            coverGoogle(paperWidth: paperWidth)
            coverDivider(paperWidth: paperWidth)
            coverGroup(paperWidth: paperWidth)
            if !session.needsCode {
                coverLink(paperWidth: paperWidth)
            }
            if session.signInFailed {
                coverFail(paperWidth: paperWidth)
            }
        }
    }

    private func coverMasthead(paperWidth: CGFloat) -> some View {
        let leaf = coverBox(CoverLayoutKt.COVER_LEAF, paperWidth: paperWidth)
        let title = coverBox(CoverLayoutKt.COVER_TITLE, paperWidth: paperWidth)
        let slogan = coverBox(CoverLayoutKt.COVER_SLOGAN, paperWidth: paperWidth)
        return ZStack(alignment: .topLeading) {
            CoverTrellisLeaf(paperWidth: paperWidth)
                .offset(x: leaf.minX, y: leaf.minY)
            CoverHandLabel(
                text: JournalCopy.productName,
                size: coverPaper(CoverLayoutKt.COVER_TITLE_FONT, paperWidth: paperWidth),
                color: JournalLook.cleanWhite.leaf
            )
            .offset(x: title.minX, y: title.minY)
            CoverHandLabel(
                text: JournalCopy.slogan,
                size: coverPaper(CoverLayoutKt.COVER_SLOGAN_FONT, paperWidth: paperWidth),
                color: JournalLook.cleanWhite.leaf
            )
            .offset(x: slogan.minX, y: slogan.minY)
        }
    }

    private func coverGoogle(paperWidth: CGFloat) -> some View {
        let box = coverBox(CoverLayoutKt.COVER_GOOGLE, paperWidth: paperWidth)
        return CoverInkButton(
            title: JournalCopy.signInGoogle,
            theme: .cleanWhite,
            paperWidth: paperWidth,
            seed: CGFloat(CoverLayoutKt.COVER_GOOGLE_SEED)
        ) {
            session.signInWithGoogle()
        }
        .frame(width: box.width, height: box.height)
        .offset(x: box.minX, y: box.minY)
    }

    private func coverDivider(paperWidth: CGFloat) -> some View {
        let box = coverBox(CoverLayoutKt.COVER_DIVIDER, paperWidth: paperWidth)
        return CoverOrDivider(theme: .cleanWhite, paperWidth: paperWidth)
            .frame(width: box.width, height: box.height)
            .offset(x: box.minX, y: box.minY)
    }

    private func coverGroup(paperWidth: CGFloat) -> some View {
        let group = coverBox(CoverLayoutKt.COVER_GROUP, paperWidth: paperWidth)
        return ZStack(alignment: .topLeading) {
            CoverStrokeRoundRect(
                cornerRadius: coverPaper(CoverLayoutKt.COVER_GROUP_CORNER, paperWidth: paperWidth),
                seed: CGFloat(CoverLayoutKt.COVER_GROUP_SEED),
                paperWidth: paperWidth
            )
            .stroke(JournalLook.cleanWhite.leaf, style: coverStrokeStyle(paperWidth: paperWidth))
            .frame(width: group.width, height: group.height)
            .offset(x: group.minX, y: group.minY)
            if session.needsCode {
                coverCode(paperWidth: paperWidth)
            } else {
                coverEmailFields(paperWidth: paperWidth)
            }
        }
    }

    private func coverEmailFields(paperWidth: CGFloat) -> some View {
        let email = coverBox(CoverLayoutKt.COVER_EMAIL, paperWidth: paperWidth)
        let password = coverBox(CoverLayoutKt.COVER_PASSWORD, paperWidth: paperWidth)
        let action = coverBox(actionBox, paperWidth: paperWidth)
        return ZStack(alignment: .topLeading) {
            coverInkField(
                placeholder: JournalCopy.email,
                text: $session.email,
                box: email,
                paperWidth: paperWidth,
                kind: .email
            )
            coverInkField(
                placeholder: JournalCopy.password,
                text: $session.password,
                box: password,
                paperWidth: paperWidth,
                kind: .password
            )
            coverAction(box: action, paperWidth: paperWidth)
        }
    }

    private func coverCode(paperWidth: CGFloat) -> some View {
        let email = coverBox(CoverLayoutKt.COVER_EMAIL, paperWidth: paperWidth)
        let action = coverBox(CoverLayoutKt.COVER_SIGN_IN, paperWidth: paperWidth)
        return ZStack(alignment: .topLeading) {
            coverInkField(
                placeholder: JournalCopy.signInCode,
                text: $code,
                box: email,
                paperWidth: paperWidth,
                kind: .code
            )
            CoverInkButton(
                title: JournalCopy.signInVerify,
                theme: .cleanWhite,
                paperWidth: paperWidth,
                seed: CGFloat(CoverLayoutKt.COVER_ACTION_SEED)
            ) {
                Task { await session.verifyClerkCode(code) }
            }
            .frame(width: action.width, height: action.height)
            .offset(x: action.minX, y: action.minY)
        }
    }

    private func coverInkField(
        placeholder: String,
        text: Binding<String>,
        box: CGRect,
        paperWidth: CGFloat,
        kind: CoverFieldKind
    ) -> some View {
        CoverInkField(
            placeholder: placeholder,
            text: text,
            theme: .cleanWhite,
            paperWidth: paperWidth,
            kind: kind,
            seed: coverFieldSeed(kind)
        )
        .frame(width: box.width, height: box.height)
        .offset(x: box.minX, y: box.minY)
    }

    private func coverFieldSeed(_ kind: CoverFieldKind) -> CGFloat {
        kind == .password
            ? CGFloat(CoverLayoutKt.COVER_PASSWORD_SEED)
            : CGFloat(CoverLayoutKt.COVER_EMAIL_SEED)
    }

    private func coverAction(box: CGRect, paperWidth: CGFloat) -> some View {
        CoverInkButton(
            title: actionTitle,
            theme: .cleanWhite,
            paperWidth: paperWidth,
            seed: CGFloat(CoverLayoutKt.COVER_ACTION_SEED)
        ) {
            Task { await submit() }
        }
        .frame(width: box.width, height: box.height)
        .offset(x: box.minX, y: box.minY)
    }

    private func coverLink(paperWidth: CGFloat) -> some View {
        let link = coverBox(linkBox, paperWidth: paperWidth)
        let underline = session.creatingAccount
            ? CoverLayoutKt.COVER_CREATE_UNDERLINE
            : CoverLayoutKt.COVER_SIGN_IN_UNDERLINE
        let underlineBox = coverBox(underline, paperWidth: paperWidth)
        return ZStack(alignment: .topLeading) {
            CoverAccountLink(
                title: accountLinkTitle,
                theme: .cleanWhite,
                paperWidth: paperWidth,
                action: toggleAccountMode
            )
            .offset(x: link.minX, y: link.minY)
            CoverStrokeRule(
                seed: CGFloat(CoverLayoutKt.COVER_UNDERLINE_SEED),
                paperWidth: paperWidth
            )
            .stroke(
                JournalLook.cleanWhite.muted,
                style: StrokeStyle(
                    lineWidth: coverPaper(
                        CoverLayoutKt.COVER_UNDERLINE_STROKE,
                        paperWidth: paperWidth
                    ),
                    lineCap: .round,
                    lineJoin: .round
                )
            )
            .frame(width: underlineBox.width, height: underlineBox.height)
            .offset(x: underlineBox.minX, y: underlineBox.minY)
        }
    }

    private func coverFail(paperWidth: CGFloat) -> some View {
        let underlineTop = session.creatingAccount
            ? CoverLayoutKt.COVER_CREATE_UNDERLINE_TOP
            : CoverLayoutKt.COVER_SIGN_IN_UNDERLINE_TOP
        let underlineHeight = session.creatingAccount
            ? CoverLayoutKt.COVER_CREATE_UNDERLINE_HEIGHT
            : CoverLayoutKt.COVER_SIGN_IN_UNDERLINE_HEIGHT
        let top = underlineTop + underlineHeight + CoverLayoutKt.COVER_FAILED_GAP
        return CoverHandLabel(
            text: JournalCopy.signInFailed,
            size: coverPaper(CoverLayoutKt.COVER_BODY_FONT, paperWidth: paperWidth),
            color: JournalLook.cleanWhite.muted
        )
        .offset(
            x: coverPaper(CoverLayoutKt.COVER_SIGN_IN_LINK_LEFT, paperWidth: paperWidth),
            y: coverPaper(top, paperWidth: paperWidth)
        )
        .accessibilityLabel(JournalCopy.signInFailed)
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

/**
 Sizes the journal paper to the approved 986 by 2124 page inside the offered space.
 */
func coverPaperSize(in available: CGSize) -> CGSize {
    let drawingWidth = CGFloat(CoverLayoutKt.COVER_DRAWING_PAPER_WIDTH)
    let drawingHeight = CGFloat(CoverLayoutKt.COVER_DRAWING_PAPER_HEIGHT)
    let width = min(available.width, available.height * drawingWidth / drawingHeight)
    return CGSize(width: width, height: width * drawingHeight / drawingWidth)
}
