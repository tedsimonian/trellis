import UIKit

private let coverGlyphByteMax = 255.0
private let coverPaperBytesPerPixel = 4

/**
 Draws the cover paper into a bitmap whose pixels the Android masks can rewrite.
 */
func coverOwnedPaperImage(width: CGFloat, height: CGFloat, draw: (CGContext) -> Void) -> UIImage {
    let pixelWidth = Int(width)
    let pixelHeight = Int(height)
    let bytesPerRow = pixelWidth * coverPaperBytesPerPixel
    var pixels = [UInt8](repeating: 0, count: bytesPerRow * pixelHeight)
    return pixels.withUnsafeMutableBytes { raw in
        guard let context = CGContext(
            data: raw.baseAddress,
            width: pixelWidth,
            height: pixelHeight,
            bitsPerComponent: 8,
            bytesPerRow: bytesPerRow,
            space: CGColorSpaceCreateDeviceRGB(),
            bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
        ) else {
            return UIImage()
        }
        context.translateBy(x: 0, y: height)
        context.scaleBy(x: 1, y: -1)
        UIGraphicsPushContext(context)
        draw(context)
        UIGraphicsPopContext()
        guard let image = context.makeImage() else {
            return UIImage()
        }
        return UIImage(cgImage: image, scale: 1, orientation: .up)
    }
}

struct CoverAndroidGlyph {
    let name: String
    let origin: CGPoint
    let color: UIColor
}

/**
 Blends one Android Caveat coverage mask onto the cover paper.
 */
func drawCoverAndroidGlyph(_ glyph: CoverAndroidGlyph, in context: CGContext) {
    guard let mask = coverAndroidGlyphMask(glyph.name) else {
        return
    }
    guard let data = context.data else {
        return
    }
    let pixels = data.bindMemory(to: UInt8.self, capacity: context.height * context.bytesPerRow)
    var red: CGFloat = 0
    var green: CGFloat = 0
    var blue: CGFloat = 0
    var alpha: CGFloat = 0
    glyph.color.getRed(&red, green: &green, blue: &blue, alpha: &alpha)
    let ink = CoverGlyphInk(
        red: Int((red * coverGlyphByteMax).rounded()),
        green: Int((green * coverGlyphByteMax).rounded()),
        blue: Int((blue * coverGlyphByteMax).rounded())
    )
    let originX = Int(glyph.origin.x.rounded())
    let originY = Int(glyph.origin.y.rounded())
    for row in 0..<mask.height {
        let destY = originY + row
        if destY < 0 || destY >= context.height {
            continue
        }
        for column in 0..<mask.width {
            let destX = originX + column
            if destX < 0 || destX >= context.width {
                continue
            }
            let coverage = mask.coverage[row * mask.width + column]
            if coverage == 0 {
                continue
            }
            let index = destY * context.bytesPerRow + destX * 4
            blendCoverGlyphPixel(
                pixels,
                index: index,
                coverage: coverage,
                ink: ink
            )
        }
    }
}

private struct CoverGlyphMask {
    let width: Int
    let height: Int
    let coverage: [UInt8]
}

private struct CoverGlyphInk {
    let red: Int
    let green: Int
    let blue: Int
}

/**
 Loads a bundled Android coverage mask by name.
 */
private func coverAndroidGlyphMask(_ name: String) -> CoverGlyphMask? {
    guard let url = Bundle.main.url(
        forResource: name,
        withExtension: "png",
        subdirectory: "CoverGlyphs"
    ) else {
        return nil
    }
    guard let image = UIImage(contentsOfFile: url.path)?.cgImage else {
        return nil
    }
    let width = image.width
    let height = image.height
    var pixels = [UInt8](repeating: 0, count: width * height)
    guard let buffer = CGContext(
        data: &pixels,
        width: width,
        height: height,
        bitsPerComponent: 8,
        bytesPerRow: width,
        space: CGColorSpaceCreateDeviceGray(),
        bitmapInfo: CGImageAlphaInfo.none.rawValue
    ) else {
        return nil
    }
    buffer.draw(image, in: CGRect(x: 0, y: 0, width: width, height: height))
    return CoverGlyphMask(width: width, height: height, coverage: pixels)
}

private func blendCoverGlyphPixel(
    _ pixels: UnsafeMutablePointer<UInt8>,
    index: Int,
    coverage: UInt8,
    ink: CoverGlyphInk
) {
    let amount = Double(coverage) / coverGlyphByteMax
    pixels[index] = blendCoverGlyphByte(paper: Int(pixels[index]), ink: ink.red, coverage: amount)
    pixels[index + 1] = blendCoverGlyphByte(paper: Int(pixels[index + 1]), ink: ink.green, coverage: amount)
    pixels[index + 2] = blendCoverGlyphByte(paper: Int(pixels[index + 2]), ink: ink.blue, coverage: amount)
}

private func blendCoverGlyphByte(paper: Int, ink: Int, coverage: Double) -> UInt8 {
    let value = Double(paper) + Double(ink - paper) * coverage
    return UInt8(min(max(value.rounded(), 0), coverGlyphByteMax))
}

/**
 Returns the bundled Android mask size, or nil when that string has no mask.
 */
func coverAndroidGlyphSize(_ name: String) -> CGSize? {
    guard let mask = coverAndroidGlyphMask(name) else {
        return nil
    }
    return CGSize(width: mask.width, height: mask.height)
}

/**
 Draws the Android Caveat raster for a cover string, or the Core Text outline when no mask is bundled.
 */
func drawCoverAndroidLabel(
    text: String,
    size: CGFloat,
    color: UIColor,
    box: CGRect,
    in context: CGContext
) {
    if let name = coverAndroidGlyphName(text) {
        drawCoverAndroidGlyph(
            CoverAndroidGlyph(name: name, origin: box.origin, color: color),
            in: context
        )
        return
    }
    let bounds = coverHandInk(text: text, size: size)
    let origin = coverHandDrawOrigin(bounds: bounds)
    drawCoverHand(
        CoverHandDraw(
            text: text,
            size: size,
            color: color,
            origin: CGPoint(x: box.minX + origin.x, y: box.minY + origin.y),
            shape: .contextual
        ),
        in: context
    )
}

private func coverAndroidGlyphName(_ text: String) -> String? {
    switch text {
    case JournalCopy.productName:
        return "title"
    case JournalCopy.slogan:
        return "slogan"
    case JournalCopy.orWord:
        return "or"
    case JournalCopy.noAccountYet:
        return "signin-link"
    case JournalCopy.alreadyHaveAccount:
        return "create-link"
    case JournalCopy.email:
        return "email"
    case JournalCopy.password:
        return "password"
    default:
        return nil
    }
}

/**
 Draws one hard stroke mask extracted from the Android cover paper.
 */
func drawCoverAndroidStroke(name: String, origin: CGPoint, color: UIColor, in context: CGContext) {
    drawCoverAndroidGlyph(
        CoverAndroidGlyph(name: name, origin: origin, color: color),
        in: context
    )
}

/**
 Draws the Android Caveat raster centered in a cover button.
 */
func drawCoverAndroidButton(
    title: String,
    box: CGRect,
    color: UIColor,
    in context: CGContext
) {
    let name: String
    if title == JournalCopy.signInGoogle {
        name = "google"
    } else if title == JournalCopy.signIn {
        name = "signin"
    } else if title == JournalCopy.createAccount {
        name = "create"
    } else {
        return
    }
    drawCoverAndroidGlyph(
        CoverAndroidGlyph(name: name, origin: box.origin, color: color),
        in: context
    )
}
