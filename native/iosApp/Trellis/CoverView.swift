import Shared
import SwiftUI

struct CoverView: View {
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
    @State private var tallestPage: CGFloat = 0

    var body: some View {
        GeometryReader { proxy in
            let pageHeight = max(tallestPage, proxy.size.height)
            let paper = coverPaperSize(in: CGSize(width: proxy.size.width, height: pageHeight))
            ZStack(alignment: .top) {
                Rectangle()
                    .fill(JournalLook.cleanWhite.paper)
                    .frame(width: paper.width, height: paper.height)
                scrollingPage(paper: paper)
                    .frame(width: paper.width, height: min(paper.height, proxy.size.height))
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
            .onChange(of: proxy.size.height, initial: true) { _, height in
                tallestPage = max(tallestPage, height)
            }
        }
    }

    /**
     Lets the page scroll under the keyboard, and brings the button into view once it is up. The
     paper keeps the size it had without the keyboard.
     */
    private func scrollingPage(paper: CGSize) -> some View {
        ScrollViewReader { scroller in
            ScrollView {
                coverContents(paperWidth: paper.width)
                    .padding(.top, drop(paperWidth: paper.width))
                    .frame(width: paper.width, height: paper.height, alignment: .topLeading)
            }
            .scrollBounceBehavior(.basedOnSize)
            .scrollIndicators(.hidden)
            .onReceive(NotificationCenter.default.publisher(for: UIResponder.keyboardDidShowNotification)) { _ in
                withAnimation { scroller.scrollTo(coverSubmitMark, anchor: .bottom) }
            }
        }
    }

    private func drop(paperWidth: CGFloat) -> CGFloat {
        coverPaper(CoverLayoutKt.coverDrop(offersEmail: session.offersEmail), paperWidth: paperWidth)
    }

    private func coverContents(paperWidth: CGFloat) -> some View {
        ZStack(alignment: .topLeading) {
            coverMasthead(paperWidth: paperWidth)
            if session.cover.step == CoverStep.signin || session.creatingAccount {
                CoverSignInPage(paperWidth: paperWidth)
            } else {
                CoverNotePage(paperWidth: paperWidth)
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
}

struct CoverNoticeText: View {
    let notice: CoverNotice
    let paperWidth: CGFloat

    var body: some View {
        CoverHandNote(
            text: CoverCopy.notice(notice),
            color: JournalLook.cleanWhite.muted,
            paperWidth: paperWidth
        )
        .onChange(of: notice, initial: true) { _, latest in
            AccessibilityNotification.Announcement(CoverCopy.notice(latest)).post()
        }
    }
}

let coverSubmitMark = "cover-submit"

/**
 Sizes the journal paper to the approved 986 by 2124 page inside the offered space.
 */
func coverPaperSize(in available: CGSize) -> CGSize {
    let drawingWidth = CGFloat(CoverLayoutKt.COVER_DRAWING_PAPER_WIDTH)
    let drawingHeight = CGFloat(CoverLayoutKt.COVER_DRAWING_PAPER_HEIGHT)
    let width = min(available.width, available.height * drawingWidth / drawingHeight)
    return CGSize(width: width, height: width * drawingHeight / drawingWidth)
}
