import Shared
import UIKit

struct CoverPackedStroke {
    let packed: KotlinFloatArray
    let origin: CGPoint
    let color: UIColor
    let width: CGFloat
}

/**
 Strokes one packed hand-drawn path onto the cover paper.
 */
func strokeCoverPacked(_ stroke: CoverPackedStroke, in context: CGContext) {
    context.saveGState()
    strokeCoverPath(stroke, in: context)
    context.restoreGState()
}

private func strokeCoverPath(_ stroke: CoverPackedStroke, in context: CGContext) {
    context.setShouldAntialias(true)
    context.setStrokeColor(stroke.color.cgColor)
    context.setLineWidth(stroke.width)
    context.setLineCap(.round)
    context.setLineJoin(.round)
    context.beginPath()
    let count = Int(stroke.packed.size)
    var index = 0
    while index + 1 < count {
        let point = CGPoint(
            x: stroke.origin.x + CGFloat(stroke.packed.get(index: Int32(index))),
            y: stroke.origin.y + CGFloat(stroke.packed.get(index: Int32(index + 1)))
        )
        if index == 0 {
            context.move(to: point)
        } else {
            context.addLine(to: point)
        }
        index += 2
    }
    context.strokePath()
}
