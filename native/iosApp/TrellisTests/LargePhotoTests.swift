import Foundation
import Shared
import Testing
import UIKit
@testable import Trellis

private let bytesInAPixel = 4
private let mostPhotoBytes = 4_194_304

private func noisyPhoto(width: Int, height: Int) throws -> Data {
    var pixels = Data(count: width * height * bytesInAPixel)
    pixels.withUnsafeMutableBytes { arc4random_buf($0.baseAddress, $0.count) }
    let provider = try #require(CGDataProvider(data: pixels as CFData))
    let picture = try #require(CGImage(
        width: width,
        height: height,
        bitsPerComponent: 8,
        bitsPerPixel: 8 * bytesInAPixel,
        bytesPerRow: width * bytesInAPixel,
        space: CGColorSpaceCreateDeviceRGB(),
        bitmapInfo: CGBitmapInfo(rawValue: CGImageAlphaInfo.noneSkipLast.rawValue),
        provider: provider,
        decode: nil,
        shouldInterpolate: false,
        intent: .defaultIntent
    ))
    return try #require(UIImage(cgImage: picture).jpegData(compressionQuality: 1))
}

@Test(arguments: [(8064, 6048), (2048, 2048)])
func aLargePhotoIsKeptSmallEnoughToSend(width: Int, height: Int) throws {
    let folder = PhotoFolder(url: URL.temporaryDirectory.appending(path: UUID().uuidString))
    let picked = try noisyPhoto(width: width, height: height)
    #expect(picked.count > mostPhotoBytes)
    #expect(folder.keep(picked, photoId: "large"))
    let kept = try #require(folder.data("large"))
    #expect(kept.count <= mostPhotoBytes)
    let drawn = try #require(UIImage(data: kept)?.cgImage)
    #expect(max(drawn.width, drawn.height) == longestKeptSide)
}
