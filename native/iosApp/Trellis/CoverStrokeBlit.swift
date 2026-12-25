import Shared
import UIKit

struct CoverPackedStroke {
    let packed: KotlinFloatArray
    let origin: CGPoint
    let color: UIColor
    let width: CGFloat
    let hard: Bool
}

func strokeCoverPacked(_ stroke: CoverPackedStroke, in context: CGContext) {
    if stroke.hard {
        strokeCoverPackedHard(stroke, onto: context)
        return
    }
    context.saveGState()
    strokeCoverPath(stroke, in: context)
    context.restoreGState()
}

private func strokeCoverPackedHard(_ stroke: CoverPackedStroke, onto context: CGContext) {
    let size = CGSize(
        width: CGFloat(CoverLayoutKt.COVER_DRAWING_PAPER_WIDTH),
        height: CGFloat(CoverLayoutKt.COVER_DRAWING_PAPER_HEIGHT)
    )
    let format = UIGraphicsImageRendererFormat()
    format.scale = 1
    format.opaque = false
    let layer = UIGraphicsImageRenderer(size: size, format: format).image { rendererContext in
        strokeCoverPath(stroke, in: rendererContext.cgContext)
    }
    blitCoverHardStroke(layer, color: stroke.color, onto: context)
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

private func blitCoverHardStroke(_ layer: UIImage, color: UIColor, onto context: CGContext) {
    guard let image = layer.cgImage else {
        return
    }
    let width = image.width
    let height = image.height
    let stride = width * 4
    var pixels = [UInt8](repeating: 0, count: height * stride)
    guard let buffer = CGContext(
        data: &pixels,
        width: width,
        height: height,
        bitsPerComponent: 8,
        bytesPerRow: stride,
        space: CGColorSpaceCreateDeviceRGB(),
        bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
    ) else {
        return
    }
    buffer.draw(image, in: CGRect(x: 0, y: 0, width: width, height: height))
    context.saveGState()
    context.setFillColor(color.cgColor)
    for row in 0..<height {
        for column in 0..<width where pixels[row * stride + column * 4 + 3] >= 128 {
            context.fill(CGRect(x: column, y: row, width: 1, height: 1))
        }
    }
    context.restoreGState()
}
