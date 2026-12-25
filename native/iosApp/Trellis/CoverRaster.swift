import Shared
import UIKit
/**
 Draws the cover on the 986 by 2124 paper, one pixel per drawing unit.
 */
@MainActor
func coverRasterImage(session: JournalSession) -> UIImage {
    let width = CGFloat(CoverLayoutKt.COVER_DRAWING_PAPER_WIDTH)
    let height = CGFloat(CoverLayoutKt.COVER_DRAWING_PAPER_HEIGHT)
    return coverOwnedPaperImage(width: width, height: height) { context in
        UIColor(session.theme.paper).setFill()
        context.fill(CGRect(x: 0, y: 0, width: width, height: height))
        drawCoverRaster(session: session, paperWidth: width, in: context)
    }
}
@MainActor
private func drawCoverRaster(session: JournalSession, paperWidth: CGFloat, in context: CGContext) {
    drawCoverLeaf(paperWidth: paperWidth)
    drawCoverAndroidLabel(
        text: JournalCopy.productName,
        size: coverPaper(CoverLayoutKt.COVER_TITLE_FONT, paperWidth: paperWidth),
        color: UIColor(session.theme.leaf),
        box: coverBox(CoverLayoutKt.COVER_TITLE, paperWidth: paperWidth),
        in: context
    )
    drawCoverAndroidLabel(
        text: JournalCopy.slogan,
        size: coverPaper(CoverLayoutKt.COVER_SLOGAN_FONT, paperWidth: paperWidth),
        color: UIColor(session.theme.leaf),
        box: coverBox(CoverLayoutKt.COVER_SLOGAN, paperWidth: paperWidth),
        in: context
    )
    drawCoverButton(
        CoverButtonDraw(
            title: JournalCopy.signInGoogle,
            box: coverBox(CoverLayoutKt.COVER_GOOGLE, paperWidth: paperWidth),
            stroke: "google-stroke",
            strokeOrigin: CGPoint(x: coverGoogleStrokeLeft, y: coverGoogleStrokeTop),
            color: UIColor(session.theme.ink)
        ),
        in: context
    )
    drawCoverDivider(session: session, paperWidth: paperWidth, in: context)
    drawCoverGroup(session: session, paperWidth: paperWidth, in: context)
    drawCoverLink(session: session, paperWidth: paperWidth, in: context)
    drawCoverFailure(session: session, paperWidth: paperWidth, in: context)
}

private func drawCoverLeaf(paperWidth: CGFloat) {
    let leaf = coverBox(CoverLayoutKt.COVER_LEAF, paperWidth: paperWidth)
    let side = leaf.height * CGFloat(CoverLayoutKt.COVER_MARK_SIDE / CoverLayoutKt.COVER_MARK_LEAF_HEIGHT)
    let origin = CGPoint(
        x: leaf.minX - side * CGFloat(CoverLayoutKt.COVER_MARK_LEAF_LEFT / CoverLayoutKt.COVER_MARK_SIDE),
        y: leaf.minY - side * CGFloat(CoverLayoutKt.COVER_MARK_LEAF_TOP / CoverLayoutKt.COVER_MARK_SIDE)
    )
    guard let mark = UIImage(named: "TrellisMark") else {
        return
    }
    let pixelSide = side.rounded()
    let scaled = coverScaledMark(mark, side: pixelSide)
    scaled.draw(at: CGPoint(x: origin.x.rounded(), y: origin.y.rounded()))
}

private func coverScaledMark(_ mark: UIImage, side: CGFloat) -> UIImage {
    let format = UIGraphicsImageRendererFormat()
    format.scale = 1
    format.opaque = false
    let size = CGSize(width: side, height: side)
    return UIGraphicsImageRenderer(size: size, format: format).image { rendererContext in
        rendererContext.cgContext.interpolationQuality = .medium
        mark.draw(in: CGRect(origin: .zero, size: size))
    }
}

private struct CoverButtonDraw {
    let title: String
    let box: CGRect
    let stroke: String
    let strokeOrigin: CGPoint
    let color: UIColor
}

private func drawCoverButton(_ button: CoverButtonDraw, in context: CGContext) {
    drawCoverAndroidButton(
        title: button.title,
        box: button.box,
        color: button.color,
        in: context
    )
    drawCoverAndroidStroke(
        name: button.stroke,
        origin: button.strokeOrigin,
        color: button.color,
        in: context
    )
}

@MainActor
private func drawCoverDivider(session: JournalSession, paperWidth: CGFloat, in context: CGContext) {
    let font = coverPaper(CoverLayoutKt.COVER_OR_FONT, paperWidth: paperWidth)
    let word = coverHandInk(text: JournalCopy.orWord, size: font)
    let maskSize = coverAndroidGlyphSize("or")
    let wordWidth = maskSize?.width ?? ceil(word.width)
    let wordHeight = maskSize?.height ?? ceil(word.height)
    let ink = UIColor(session.theme.ink)
    drawCoverAndroidStroke(
        name: "or-left-stroke",
        origin: CGPoint(x: coverOrLeftStrokeLeft, y: coverOrStrokeTop),
        color: ink,
        in: context
    )
    drawCoverAndroidLabel(
        text: JournalCopy.orWord,
        size: font,
        color: ink,
        box: CGRect(
            x: coverOrWordLeft,
            y: coverOrWordTop,
            width: wordWidth,
            height: wordHeight
        ),
        in: context
    )
    drawCoverAndroidStroke(
        name: "or-right-stroke",
        origin: CGPoint(x: coverOrRightStrokeLeft, y: coverOrStrokeTop),
        color: ink,
        in: context
    )
}

@MainActor
private func drawCoverGroup(session: JournalSession, paperWidth: CGFloat, in context: CGContext) {
    let group = coverBox(CoverLayoutKt.COVER_GROUP, paperWidth: paperWidth)
    strokeCoverRoundRect(
        CoverRoundRectDraw(
            box: group,
            corner: coverPaper(CoverLayoutKt.COVER_GROUP_CORNER, paperWidth: paperWidth),
            seed: CGFloat(CoverLayoutKt.COVER_GROUP_SEED),
            paperWidth: paperWidth,
            color: UIColor(session.theme.leaf)
        ),
        in: context
    )
    drawCoverField(
        CoverFieldDraw(
            placeholder: JournalCopy.email,
            entered: session.email,
            secret: false,
            box: coverBox(CoverLayoutKt.COVER_EMAIL, paperWidth: paperWidth),
            seed: CGFloat(CoverLayoutKt.COVER_EMAIL_SEED),
            paperWidth: paperWidth
        ),
        session: session,
        in: context
    )
    drawCoverField(
        CoverFieldDraw(
            placeholder: JournalCopy.password,
            entered: session.password,
            secret: true,
            box: coverBox(CoverLayoutKt.COVER_PASSWORD, paperWidth: paperWidth),
            seed: CGFloat(CoverLayoutKt.COVER_PASSWORD_SEED),
            paperWidth: paperWidth
        ),
        session: session,
        in: context
    )
    drawCoverAction(session: session, paperWidth: paperWidth, in: context)
}

@MainActor
private func drawCoverAction(session: JournalSession, paperWidth: CGFloat, in context: CGContext) {
    let action = session.creatingAccount ? CoverLayoutKt.COVER_CREATE : CoverLayoutKt.COVER_SIGN_IN
    let title = session.creatingAccount ? JournalCopy.createAccount : JournalCopy.signIn
    let strokeLeft = session.creatingAccount
        ? CoverLayoutKt.COVER_CREATE_LEFT
        : CoverLayoutKt.COVER_SIGN_IN_LEFT
    drawCoverButton(
        CoverButtonDraw(
            title: title,
            box: coverBox(action, paperWidth: paperWidth),
            stroke: session.creatingAccount ? "create-stroke" : "signin-stroke",
            strokeOrigin: CGPoint(
                x: coverPaper(strokeLeft, paperWidth: paperWidth),
                y: coverActionStrokeTop
            ),
            color: UIColor(session.theme.ink)
        ),
        in: context
    )
}

private struct CoverFieldDraw {
    let placeholder: String
    let entered: String
    let secret: Bool
    let box: CGRect
    let seed: CGFloat
    let paperWidth: CGFloat
}

@MainActor
private func drawCoverField(
    _ field: CoverFieldDraw,
    session: JournalSession,
    in context: CGContext
) {
    strokeCoverRoundRect(
        CoverRoundRectDraw(
            box: field.box,
            corner: coverPaper(CoverLayoutKt.COVER_FIELD_CORNER, paperWidth: field.paperWidth),
            seed: field.seed,
            paperWidth: field.paperWidth,
            color: UIColor(session.theme.ink)
        ),
        in: context
    )
    let font = coverPaper(CoverLayoutKt.COVER_BODY_FONT, paperWidth: field.paperWidth)
    let inset = coverPaper(CoverLayoutKt.COVER_FIELD_INSET, paperWidth: field.paperWidth)
    let text = coverFieldText(field)
    let ink = coverHandInk(text: text, size: font)
    let top = field.box.minY + coverHandLineTop(fieldHeight: field.box.height, fontSize: font)
    let color = field.entered.isEmpty ? session.theme.muted : session.theme.ink
    if field.entered.isEmpty {
        drawCoverAndroidLabel(
            text: text,
            size: font,
            color: UIColor(color),
            box: CGRect(
                x: field.box.minX + inset,
                y: coverAndroidFieldTop(field),
                width: ink.width,
                height: ink.height
            ),
            in: context
        )
        return
    }
    drawCoverHandLabel(
        text: text,
        size: font,
        color: UIColor(color),
        box: CGRect(x: field.box.minX + inset, y: top, width: ink.width, height: ink.height),
        in: context
    )
}

private let coverEmailPlaceholderTop = 1057.0
private let coverPasswordPlaceholderTop = 1207.0
private let coverOrWordLeft = 473.0
private let coverOrWordTop = 910.0
private let coverOrLeftStrokeLeft = 108.0
private let coverOrRightStrokeLeft = 555.0
private let coverOrStrokeTop = 910.0
private let coverUnderlineStrokeLeft = 108.0
private let coverUnderlineStrokeTop = 1518.0
private let coverGoogleStrokeLeft = 142.0
private let coverGoogleStrokeTop = 769.0
private let coverActionStrokeTop = 1333.0

private func coverAndroidFieldTop(_ field: CoverFieldDraw) -> CGFloat {
    if field.placeholder == JournalCopy.password {
        return coverPasswordPlaceholderTop
    }
    return coverEmailPlaceholderTop
}

private func coverFieldText(_ field: CoverFieldDraw) -> String {
    if field.entered.isEmpty {
        return field.placeholder
    }
    if field.secret {
        return String(repeating: "•", count: field.entered.count)
    }
    return field.entered
}

@MainActor
private func drawCoverFailure(session: JournalSession, paperWidth: CGFloat, in context: CGContext) {
    guard session.signInFailed else {
        return
    }
    let top = CoverLayoutKt.COVER_SIGN_IN_UNDERLINE_TOP
        + CoverLayoutKt.COVER_SIGN_IN_UNDERLINE_HEIGHT
        + CoverLayoutKt.COVER_FAILED_GAP
    let font = coverPaper(CoverLayoutKt.COVER_BODY_FONT, paperWidth: paperWidth)
    let ink = coverHandInk(text: JournalCopy.signInFailed, size: font)
    drawCoverHandLabel(
        text: JournalCopy.signInFailed,
        size: font,
        color: UIColor(session.theme.muted),
        box: CGRect(
            x: coverPaper(CoverLayoutKt.COVER_SIGN_IN_LINK_LEFT, paperWidth: paperWidth),
            y: coverPaper(top, paperWidth: paperWidth),
            width: ink.width,
            height: ink.height
        ),
        in: context
    )
}

@MainActor
private func drawCoverLink(session: JournalSession, paperWidth: CGFloat, in context: CGContext) {
    let linkBox = session.creatingAccount ? CoverLayoutKt.COVER_CREATE_LINK : CoverLayoutKt.COVER_SIGN_IN_LINK
    let title = session.creatingAccount ? JournalCopy.alreadyHaveAccount : JournalCopy.noAccountYet
    let link = coverBox(linkBox, paperWidth: paperWidth)
    drawCoverAndroidLabel(
        text: title,
        size: coverPaper(CoverLayoutKt.COVER_LINK_FONT, paperWidth: paperWidth),
        color: UIColor(session.theme.muted),
        box: link,
        in: context
    )
    drawCoverAndroidStroke(
        name: session.creatingAccount ? "create-underline-stroke" : "signin-underline-stroke",
        origin: CGPoint(x: coverUnderlineStrokeLeft, y: coverUnderlineStrokeTop),
        color: UIColor(session.theme.muted),
        in: context
    )
}

private struct CoverRoundRectDraw {
    let box: CGRect
    let corner: CGFloat
    let seed: CGFloat
    let paperWidth: CGFloat
    let color: UIColor
}

private func strokeCoverRoundRect(_ rect: CoverRoundRectDraw, in context: CGContext) {
    let packed = CoverStrokeKt.coverRoundRectPoints(
        box: CoverStrokeBox(
            width: Float(rect.box.width),
            height: Float(rect.box.height),
            paperWidth: Float(rect.paperWidth)
        ),
        cornerRadius: Float(rect.corner),
        seed: Float(rect.seed)
    )
    strokeCoverPacked(
        CoverPackedStroke(
            packed: packed,
            origin: rect.box.origin,
            color: rect.color,
            width: coverPaper(CoverLayoutKt.COVER_STROKE, paperWidth: rect.paperWidth)
        ),
        in: context
    )
}
