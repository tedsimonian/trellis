import CoreText
import UIKit

/**
 Builds the Caveat outline Android measures with getTextPath.
 */
func coverHandPath(
    text: String,
    size: CGFloat,
    shape: CoverHandShape = .contextual
) -> CGPath? {
    guard let line = coverHandLine(text: text, size: size, shape: shape) else {
        return nil
    }
    let path = CGMutablePath()
    let runs = CTLineGetGlyphRuns(line) as? [CTRun] ?? []
    for run in runs {
        appendCoverGlyphs(run, to: path)
    }
    return path
}

private func appendCoverGlyphs(_ run: CTRun, to path: CGMutablePath) {
    let count = CTRunGetGlyphCount(run)
    guard count > 0 else {
        return
    }
    var glyphs = [CGGlyph](repeating: 0, count: count)
    var positions = [CGPoint](repeating: .zero, count: count)
    CTRunGetGlyphs(run, CFRange(), &glyphs)
    CTRunGetPositions(run, CFRange(), &positions)
    let attributes = CTRunGetAttributes(run) as NSDictionary
    guard let fontValue = attributes[kCTFontAttributeName],
          CFGetTypeID(fontValue as CFTypeRef) == CTFontGetTypeID()
    else {
        return
    }
    let runFont = unsafeBitCast(fontValue as AnyObject, to: CTFont.self)
    for index in 0..<count {
        guard let glyph = CTFontCreatePathForGlyph(runFont, glyphs[index], nil) else {
            continue
        }
        let transform = CGAffineTransform(
            translationX: positions[index].x,
            y: positions[index].y
        )
        path.addPath(glyph, transform: transform)
    }
}

enum CoverHandShape {
    case contextual
    case plain
}

struct CoverHandDraw {
    let text: String
    let size: CGFloat
    let color: UIColor
    let origin: CGPoint
    let shape: CoverHandShape
}

/**
 Fills the Caveat outline in the cover context.
 */
func drawCoverHand(_ draw: CoverHandDraw, in context: CGContext) {
    guard let path = coverHandPath(text: draw.text, size: draw.size, shape: draw.shape) else {
        return
    }
    context.saveGState()
    context.setFillColor(draw.color.cgColor)
    context.setShouldAntialias(true)
    context.translateBy(x: 0, y: draw.origin.y)
    context.scaleBy(x: 1, y: -1)
    context.translateBy(x: draw.origin.x, y: 0)
    context.addPath(path)
    context.fillPath()
    context.restoreGState()
}
