import CoreText
import Shared
import SwiftUI
import UIKit

/**
 Scales a drawing-paper length onto this phone's paper.
 */
func coverPaper(_ drawingPx: Float, paperWidth: CGFloat) -> CGFloat {
    CGFloat(CoverLayoutKt.coverPaperLength(drawingPx: drawingPx, paperWidth: Float(paperWidth)))
}

/**
 Places a drawing-paper box onto this phone's paper.
 */
func coverBox(_ box: CoverBox, paperWidth: CGFloat) -> CGRect {
    let placed = CoverLayoutKt.coverPaperBox(box: box, paperWidth: Float(paperWidth))
    return CGRect(
        x: CGFloat(placed.left),
        y: CGFloat(placed.top),
        width: CGFloat(placed.width),
        height: CGFloat(placed.height)
    )
}

/**
 Gives the shared stroke width and round joins for this paper.
 */
func coverStrokeStyle(paperWidth: CGFloat) -> StrokeStyle {
    StrokeStyle(
        lineWidth: coverPaper(CoverLayoutKt.COVER_STROKE, paperWidth: paperWidth),
        lineCap: .round,
        lineJoin: .round
    )
}

/**
 Measures Caveat ink the way the Android cover places a handwritten word.
 */
func coverHandInk(
    text: String,
    size: CGFloat,
    shape: CoverHandShape = .contextual
) -> CGRect {
    guard let path = coverHandPath(text: text, size: size, shape: shape) else {
        return CGRect(x: 0, y: 0, width: 1, height: 1)
    }
    let bounds = path.boundingBoxOfPath
    let width = max(bounds.width, 1)
    let height = max(bounds.height, 1)
    return CGRect(x: bounds.minX, y: -bounds.maxY, width: width, height: height)
}

func coverHandDrawOrigin(bounds: CGRect) -> CGPoint {
    CGPoint(x: -bounds.minX, y: -bounds.minY)
}

func coverHandLineHeight(_ size: CGFloat) -> CGFloat {
    guard let font = UIFont(name: "Caveat-Regular", size: size) else {
        return size
    }
    return font.lineHeight
}

func coverHandLineTop(fieldHeight: CGFloat, fontSize: CGFloat) -> CGFloat {
    (fieldHeight - coverHandLineHeight(fontSize)) / 2
}

/**
 Centers Caveat ink inside a button, matching the Android cover.
 */
func coverHandCenteredOrigin(bounds: CGRect, in rect: CGRect) -> CGPoint {
    CGPoint(
        x: (rect.width - bounds.width) / 2 - bounds.minX,
        y: (rect.height - bounds.height) / 2 - bounds.minY
    )
}

func coverHandLine(
    text: String,
    size: CGFloat,
    shape: CoverHandShape = .contextual
) -> CTLine? {
    guard let font = coverHandFont(size: size, shape: shape) else {
        return nil
    }
    return CTLineCreateWithAttributedString(
        NSAttributedString(string: text, attributes: [.font: font])
    )
}

func coverHandFont(size: CGFloat, shape: CoverHandShape) -> UIFont? {
    guard let base = UIFont(name: "Caveat-Regular", size: size) else {
        return nil
    }
    if shape == .contextual {
        return base
    }
    let descriptor = base.fontDescriptor.addingAttributes([
        .featureSettings: [
            [
                UIFontDescriptor.FeatureKey.type: kContextualAlternatesType,
                UIFontDescriptor.FeatureKey.selector: kContextualAlternatesOffSelector
            ]
        ]
    ])
    return UIFont(descriptor: descriptor, size: size)
}

/**
 Turns a packed shared stroke into a SwiftUI path.
 */
func sharedStrokePath(_ packed: KotlinFloatArray) -> Path {
    var path = Path()
    let count = Int(packed.size)
    var index = 0
    while index + 1 < count {
        let point = CGPoint(
            x: CGFloat(packed.get(index: Int32(index))),
            y: CGFloat(packed.get(index: Int32(index + 1)))
        )
        if index == 0 {
            path.move(to: point)
        } else {
            path.addLine(to: point)
        }
        index += 2
    }
    return path
}
