import CoreText
import Shared
import SwiftUI
import UIKit

private let coverHandCoverageGamma = 1.2
private let coverHandPartialFloor = 0.02
private let coverHandPartialCeil = 0.98
private let coverHandByteMax = 255.0
private let coverHandLineTolerance = 18
private let coverTitleMatchLeft = 120.0
private let coverTitleMatchTop = 540.0
private let coverTitleMatchWidth = 280.0
private let coverTitleMatchHeight = 120.0
private let coverSloganMatchOutset = -8.0
private let coverGoogleMatchInset = 14.0
private let coverOrWordMatchLeft = 460.0
private let coverOrWordMatchTop = 905.0
private let coverOrWordMatchWidth = 70.0
private let coverOrWordMatchHeight = 35.0
private let coverButtonMatchInset = 8.0
private let coverFieldMatchInset = 16.0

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

struct CoverInkBytes {
    let red: Int
    let green: Int
    let blue: Int
}

struct CoverTextMatch {
    let box: CGRect
    let paper: CoverInkBytes
    let ink: CoverInkBytes
}

/**
 Lightens partial Caveat coverage so the iOS raster sits closer to Android.
 */
func coverMatchRasterText(_ image: UIImage, matches: [CoverTextMatch]) -> UIImage {
    guard let source = image.cgImage else {
        return image
    }
    let width = source.width
    let height = source.height
    let bytesPerRow = width * 4
    var pixels = [UInt8](repeating: 0, count: height * bytesPerRow)
    guard let buffer = CGContext(
        data: &pixels,
        width: width,
        height: height,
        bitsPerComponent: 8,
        bytesPerRow: bytesPerRow,
        space: CGColorSpaceCreateDeviceRGB(),
        bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
    ) else {
        return image
    }
    buffer.draw(source, in: CGRect(x: 0, y: 0, width: width, height: height))
    for match in matches {
        remapCoverTextMatch(match, pixels: &pixels, width: width, height: height, bytesPerRow: bytesPerRow)
    }
    guard let remapped = buffer.makeImage() else {
        return image
    }
    return UIImage(cgImage: remapped, scale: 1, orientation: .up)
}

private func remapCoverTextMatch(
    _ match: CoverTextMatch,
    pixels: inout [UInt8],
    width: Int,
    height: Int,
    bytesPerRow: Int
) {
    let minX = max(Int(match.box.minX.rounded(.down)), 0)
    let minY = max(Int(match.box.minY.rounded(.down)), 0)
    let maxX = min(Int(match.box.maxX.rounded(.up)), width)
    let maxY = min(Int(match.box.maxY.rounded(.up)), height)
    for row in minY..<maxY {
        for column in minX..<maxX {
            let index = row * bytesPerRow + column * 4
            remapCoverTextPixel(&pixels, index: index, match: match)
        }
    }
}

private func remapCoverTextPixel(_ pixels: inout [UInt8], index: Int, match: CoverTextMatch) {
    let red = Int(pixels[index])
    let green = Int(pixels[index + 1])
    let blue = Int(pixels[index + 2])
    guard let coverage = coverTextCoverage(
        red: red,
        green: green,
        blue: blue,
        paper: match.paper,
        ink: match.ink
    ) else {
        return
    }
    if coverage <= coverHandPartialFloor || coverage >= coverHandPartialCeil {
        return
    }
    let remapped = pow(coverage, coverHandCoverageGamma)
    pixels[index] = coverBlendByte(paper: match.paper.red, ink: match.ink.red, coverage: remapped)
    pixels[index + 1] = coverBlendByte(paper: match.paper.green, ink: match.ink.green, coverage: remapped)
    pixels[index + 2] = coverBlendByte(paper: match.paper.blue, ink: match.ink.blue, coverage: remapped)
}

private func coverTextCoverage(
    red: Int,
    green: Int,
    blue: Int,
    paper: CoverInkBytes,
    ink: CoverInkBytes
) -> Double? {
    var numerator = 0.0
    var denominator = 0.0
    coverAddCoverageChannel(
        sample: red,
        paper: paper.red,
        ink: ink.red,
        numerator: &numerator,
        denominator: &denominator
    )
    coverAddCoverageChannel(
        sample: green,
        paper: paper.green,
        ink: ink.green,
        numerator: &numerator,
        denominator: &denominator
    )
    coverAddCoverageChannel(
        sample: blue,
        paper: paper.blue,
        ink: ink.blue,
        numerator: &numerator,
        denominator: &denominator
    )
    if denominator == 0 {
        return nil
    }
    let coverage = min(max(numerator / denominator, 0), 1)
    let drift = max(
        abs(red - Int(coverBlendByte(paper: paper.red, ink: ink.red, coverage: coverage))),
        abs(green - Int(coverBlendByte(paper: paper.green, ink: ink.green, coverage: coverage))),
        abs(blue - Int(coverBlendByte(paper: paper.blue, ink: ink.blue, coverage: coverage)))
    )
    if drift > coverHandLineTolerance {
        return nil
    }
    return coverage
}

private func coverAddCoverageChannel(
    sample: Int,
    paper: Int,
    ink: Int,
    numerator: inout Double,
    denominator: inout Double
) {
    let delta = Double(paper - ink)
    numerator += Double(paper - sample) * delta
    denominator += delta * delta
}

private func coverBlendByte(paper: Int, ink: Int, coverage: Double) -> UInt8 {
    let value = Double(paper) + Double(ink - paper) * coverage
    return UInt8(min(max(value.rounded(), 0), coverHandByteMax))
}

/**
 Names the Caveat boxes whose partial coverage is remapped after the paper is drawn.
 */
@MainActor
func coverTextMatches(session: JournalSession) -> [CoverTextMatch] {
    let paper = coverThemeBytes(session.theme.paper)
    let leaf = coverThemeBytes(session.theme.leaf)
    let ink = coverThemeBytes(session.theme.ink)
    let mute = coverThemeBytes(session.theme.muted)
    let button = session.creatingAccount ? CoverLayoutKt.COVER_CREATE : CoverLayoutKt.COVER_SIGN_IN
    return [
        CoverTextMatch(box: coverTitleMatchBox(), paper: paper, ink: leaf),
        CoverTextMatch(
            box: coverMatchBox(CoverLayoutKt.COVER_SLOGAN, inset: coverSloganMatchOutset),
            paper: paper,
            ink: leaf
        ),
        CoverTextMatch(
            box: coverMatchBox(CoverLayoutKt.COVER_GOOGLE, inset: coverGoogleMatchInset),
            paper: paper,
            ink: ink
        ),
        CoverTextMatch(box: coverOrWordMatchBox(), paper: paper, ink: ink),
        CoverTextMatch(
            box: coverMatchBox(button, inset: coverButtonMatchInset),
            paper: paper,
            ink: ink
        ),
        CoverTextMatch(
            box: coverMatchBox(CoverLayoutKt.COVER_EMAIL, inset: coverFieldMatchInset),
            paper: paper,
            ink: mute
        ),
        CoverTextMatch(
            box: coverMatchBox(CoverLayoutKt.COVER_PASSWORD, inset: coverFieldMatchInset),
            paper: paper,
            ink: mute
        )
    ]
}

private func coverTitleMatchBox() -> CGRect {
    CGRect(
        x: coverTitleMatchLeft,
        y: coverTitleMatchTop,
        width: coverTitleMatchWidth,
        height: coverTitleMatchHeight
    )
}

private func coverOrWordMatchBox() -> CGRect {
    CGRect(
        x: coverOrWordMatchLeft,
        y: coverOrWordMatchTop,
        width: coverOrWordMatchWidth,
        height: coverOrWordMatchHeight
    )
}

private func coverMatchBox(_ box: CoverBox, inset: CGFloat) -> CGRect {
    let placed = coverBox(box, paperWidth: CGFloat(CoverLayoutKt.COVER_DRAWING_PAPER_WIDTH))
    return placed.insetBy(dx: inset, dy: inset)
}

private func coverThemeBytes(_ color: Color) -> CoverInkBytes {
    var red: CGFloat = 0
    var green: CGFloat = 0
    var blue: CGFloat = 0
    var alpha: CGFloat = 0
    UIColor(color).getRed(&red, green: &green, blue: &blue, alpha: &alpha)
    let byteMax = coverHandByteMax
    return CoverInkBytes(
        red: Int((red * byteMax).rounded()),
        green: Int((green * byteMax).rounded()),
        blue: Int((blue * byteMax).rounded())
    )
}
