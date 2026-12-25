import UIKit

func drawCoverHandLabel(
    text: String,
    size: CGFloat,
    color: UIColor,
    box: CGRect,
    nudge: CGPoint = .zero,
    in context: CGContext
) {
    let bounds = coverHandInk(text: text, size: size)
    let origin = coverHandDrawOrigin(bounds: bounds)
    drawCoverHand(
        CoverHandDraw(
            text: text,
            size: size,
            color: color,
            origin: CGPoint(x: box.minX + origin.x + nudge.x, y: box.minY + origin.y + nudge.y)
        ),
        in: context
    )
}

func coverButtonNudge(_ title: String) -> CGPoint {
    if title == JournalCopy.signIn {
        return CGPoint(x: 0.5, y: 0)
    }
    return .zero
}
