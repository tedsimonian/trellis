import Shared
import UIKit
/**
 Draws the cover on the 986 by 2124 paper, one pixel per drawing unit.
 */
@MainActor
func coverRasterImage(session: JournalSession) -> UIImage {
    let width = CGFloat(CoverLayoutKt.COVER_DRAWING_PAPER_WIDTH)
    let height = CGFloat(CoverLayoutKt.COVER_DRAWING_PAPER_HEIGHT)
    let format = UIGraphicsImageRendererFormat()
    format.scale = 1
    format.opaque = true
    let renderer = UIGraphicsImageRenderer(size: CGSize(width: width, height: height), format: format)
    let image = renderer.image { rendererContext in
        let context = rendererContext.cgContext
        UIColor(session.theme.paper).setFill()
        context.fill(CGRect(x: 0, y: 0, width: width, height: height))
        drawCoverRaster(session: session, paperWidth: width, in: context)
    }
    return coverMatchRasterText(image, matches: coverTextMatches(session: session))
}
@MainActor
private func drawCoverRaster(session: JournalSession, paperWidth: CGFloat, in context: CGContext) {
    drawCoverLeaf(paperWidth: paperWidth)
    drawCoverHandLabel(
        text: JournalCopy.productName,
        size: coverPaper(CoverLayoutKt.COVER_TITLE_FONT, paperWidth: paperWidth),
        color: UIColor(session.theme.leaf),
        box: coverBox(CoverLayoutKt.COVER_TITLE, paperWidth: paperWidth),
        nudge: CGPoint(x: 0.35, y: 0.5),
        in: context
    )
    drawCoverHandLabel(
        text: JournalCopy.slogan,
        size: coverPaper(CoverLayoutKt.COVER_SLOGAN_FONT, paperWidth: paperWidth),
        color: UIColor(session.theme.leaf),
        box: coverBox(CoverLayoutKt.COVER_SLOGAN, paperWidth: paperWidth),
        nudge: CGPoint(x: 0, y: -0.15),
        shape: .plain,
        in: context
    )
    drawCoverButton(
        CoverButtonDraw(
            title: JournalCopy.signInGoogle,
            box: coverBox(CoverLayoutKt.COVER_GOOGLE, paperWidth: paperWidth),
            seed: CGFloat(CoverLayoutKt.COVER_GOOGLE_SEED),
            paperWidth: paperWidth,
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
    let seed: CGFloat
    let paperWidth: CGFloat
    let color: UIColor
}

private func drawCoverButton(_ button: CoverButtonDraw, in context: CGContext) {
    let packed = CoverStrokeKt.coverOvalPoints(
        box: CoverStrokeBox(
            width: Float(button.box.width),
            height: Float(button.box.height),
            paperWidth: Float(button.paperWidth)
        ),
        seed: Float(button.seed)
    )
    strokeCoverPacked(
        CoverPackedStroke(
            packed: packed,
            origin: button.box.origin,
            color: button.color,
            width: coverPaper(CoverLayoutKt.COVER_STROKE, paperWidth: button.paperWidth),
            hard: true
        ),
        in: context
    )
    let size = coverPaper(CoverLayoutKt.COVER_BODY_FONT, paperWidth: button.paperWidth)
    let bounds = coverHandInk(text: button.title, size: size)
    let origin = coverHandCenteredOrigin(bounds: bounds, in: CGRect(origin: .zero, size: button.box.size))
    let nudge = coverButtonNudge(button.title)
    drawCoverHand(
        CoverHandDraw(
            text: button.title,
            size: size,
            color: button.color,
            origin: CGPoint(x: button.box.minX + origin.x + nudge.x, y: button.box.minY + origin.y + nudge.y),
            shape: .contextual
        ),
        in: context
    )
}

@MainActor
private func drawCoverDivider(session: JournalSession, paperWidth: CGFloat, in context: CGContext) {
    let box = coverBox(CoverLayoutKt.COVER_DIVIDER, paperWidth: paperWidth)
    let font = coverPaper(CoverLayoutKt.COVER_OR_FONT, paperWidth: paperWidth)
    let word = coverHandInk(text: JournalCopy.orWord, size: font)
    let wordWidth = ceil(word.width)
    let wordHeight = ceil(word.height)
    let gap = coverPaper(CoverLayoutKt.COVER_OR_GAP, paperWidth: paperWidth)
    let ruleWidth = (box.width - wordWidth - 2 * gap) / 2
    let ink = UIColor(session.theme.ink)
    strokeCoverRule(
        CoverRuleDraw(
            origin: CGPoint(x: box.minX, y: box.minY),
            size: CGSize(width: ruleWidth, height: box.height),
            seed: CGFloat(CoverLayoutKt.COVER_OR_LEFT_SEED),
            paperWidth: paperWidth,
            color: ink,
            stroke: CoverLayoutKt.COVER_STROKE
        ),
        in: context
    )
    drawCoverHandLabel(
        text: JournalCopy.orWord,
        size: font,
        color: ink,
        box: CGRect(
            x: box.minX + ruleWidth + gap,
            y: box.minY + (box.height - wordHeight) / 2,
            width: wordWidth,
            height: wordHeight
        ),
        nudge: CGPoint(x: -0.5, y: -0.4),
        in: context
    )
    strokeCoverRule(
        CoverRuleDraw(
            origin: CGPoint(x: box.maxX - ruleWidth, y: box.minY),
            size: CGSize(width: ruleWidth, height: box.height),
            seed: CGFloat(CoverLayoutKt.COVER_OR_RIGHT_SEED),
            paperWidth: paperWidth,
            color: ink,
            stroke: CoverLayoutKt.COVER_STROKE
        ),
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
    let action = session.creatingAccount ? CoverLayoutKt.COVER_CREATE : CoverLayoutKt.COVER_SIGN_IN
    let title = session.creatingAccount ? JournalCopy.createAccount : JournalCopy.signIn
    drawCoverButton(
        CoverButtonDraw(
            title: title,
            box: coverBox(action, paperWidth: paperWidth),
            seed: CGFloat(CoverLayoutKt.COVER_ACTION_SEED),
            paperWidth: paperWidth,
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
    drawCoverHandLabel(
        text: text,
        size: font,
        color: UIColor(color),
        box: CGRect(x: field.box.minX + inset, y: top, width: ink.width, height: ink.height),
        nudge: field.placeholder == JournalCopy.email && field.entered.isEmpty
            ? CGPoint(x: 0, y: 0.25)
            : .zero,
        in: context
    )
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
    drawCoverHandLabel(
        text: title,
        size: coverPaper(CoverLayoutKt.COVER_LINK_FONT, paperWidth: paperWidth),
        color: UIColor(session.theme.muted),
        box: link,
        nudge: session.creatingAccount ? CGPoint(x: -0.25, y: 0) : CGPoint(x: 0.3, y: 0),
        shape: session.creatingAccount ? .plain : .contextual,
        in: context
    )
    let underline = session.creatingAccount
        ? CoverLayoutKt.COVER_CREATE_UNDERLINE
        : CoverLayoutKt.COVER_SIGN_IN_UNDERLINE
    let underlineBox = coverBox(underline, paperWidth: paperWidth)
    strokeCoverRule(
        CoverRuleDraw(
            origin: underlineBox.origin,
            size: underlineBox.size,
            seed: CGFloat(CoverLayoutKt.COVER_UNDERLINE_SEED),
            paperWidth: paperWidth,
            color: UIColor(session.theme.muted),
            stroke: CoverLayoutKt.COVER_UNDERLINE_STROKE
        ),
        in: context
    )
}

private struct CoverRuleDraw {
    let origin: CGPoint
    let size: CGSize
    let seed: CGFloat
    let paperWidth: CGFloat
    let color: UIColor
    let stroke: Float
}

private struct CoverRoundRectDraw {
    let box: CGRect
    let corner: CGFloat
    let seed: CGFloat
    let paperWidth: CGFloat
    let color: UIColor
}

private func strokeCoverRule(_ rule: CoverRuleDraw, in context: CGContext) {
    let packed = CoverStrokeKt.coverRulePoints(
        box: CoverStrokeBox(
            width: Float(rule.size.width),
            height: Float(rule.size.height),
            paperWidth: Float(rule.paperWidth)
        ),
        seed: Float(rule.seed)
    )
    strokeCoverPacked(
        CoverPackedStroke(
            packed: packed,
            origin: rule.origin,
            color: rule.color,
            width: coverPaper(rule.stroke, paperWidth: rule.paperWidth),
            hard: true
        ),
        in: context
    )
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
            width: coverPaper(CoverLayoutKt.COVER_STROKE, paperWidth: rect.paperWidth),
            hard: false
        ),
        in: context
    )
}
