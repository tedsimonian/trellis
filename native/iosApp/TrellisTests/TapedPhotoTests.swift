import CoreGraphics
import Foundation
import ImageIO
import Shared
import Testing
import UniformTypeIdentifiers
@testable import Trellis

private let widePhoto = CGSize(width: 3000, height: 1500)

private func emptyFolder() -> PhotoFolder {
    PhotoFolder(url: URL.temporaryDirectory.appending(path: UUID().uuidString))
}

private func photoTakenAtHome(type: UTType) throws -> Data {
    let context = try #require(CGContext(
        data: nil,
        width: Int(widePhoto.width),
        height: Int(widePhoto.height),
        bitsPerComponent: 8,
        bytesPerRow: 0,
        space: CGColorSpaceCreateDeviceRGB(),
        bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue
    ))
    let image = try #require(context.makeImage())
    let data = NSMutableData()
    let destination = try #require(CGImageDestinationCreateWithData(data, type.identifier as CFString, 1, nil))
    let place: [CFString: Any] = [
        kCGImagePropertyGPSLatitude: 37.5,
        kCGImagePropertyGPSLatitudeRef: "N",
        kCGImagePropertyGPSLongitude: 127.0,
        kCGImagePropertyGPSLongitudeRef: "E"
    ]
    CGImageDestinationAddImage(destination, image, [kCGImagePropertyGPSDictionary: place] as CFDictionary)
    #expect(CGImageDestinationFinalize(destination))
    return data as Data
}

private func properties(of data: Data) throws -> [CFString: Any] {
    let source = try #require(CGImageSourceCreateWithData(data as CFData, nil))
    return try #require(CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [CFString: Any])
}

@Test func aKeptPhotoIsASmallerJpegWithoutItsPlace() throws {
    let folder = emptyFolder()
    let picked = try photoTakenAtHome(type: .jpeg)
    #expect(try properties(of: picked)[kCGImagePropertyGPSDictionary] != nil)
    #expect(folder.keep(picked, photoId: "tomato"))
    let kept = try #require(folder.data("tomato"))
    let read = try properties(of: kept)
    #expect(read[kCGImagePropertyGPSDictionary] == nil)
    #expect(read[kCGImagePropertyPixelWidth] as? Int == longestKeptSide)
}

@Test func anUnreadablePhotoIsNotKept() {
    let folder = emptyFolder()
    #expect(!folder.keep(Data("not a photo".utf8), photoId: "tomato"))
    #expect(folder.data("tomato") == nil)
}

@Test func aRemovedPhotoLeavesThePhone() throws {
    let folder = emptyFolder()
    let picked = try photoTakenAtHome(type: .png)
    #expect(folder.keep(picked, photoId: "tomato"))
    #expect(folder.keep(picked, photoId: "basil"))
    folder.delete(["tomato"])
    #expect(folder.data("tomato") == nil)
    #expect(folder.data("basil") != nil)
}

@Test func aRemovalStillWaitsAfterARestart() throws {
    let photo = JournalPhoto(id: "a", day: "2026-12-22", taskId: "pinch", state: .kept)
    let removed = JournalPhotoKt.photosWithout(photos: [photo], photoId: "a")
    let stored = try JSONEncoder().encode(removed.map(StoredPhoto.init))
    let read = try JSONDecoder().decode([StoredPhoto].self, from: stored).compactMap(\.photo)
    #expect(read.map(\.state) == [.removing])
    #expect(JournalPhotoKt.photosOnPage(photos: read, day: "2026-12-22").isEmpty)
}

@Test func aStoredPhotoReadsBackAfterARestart() throws {
    let photo = JournalPhoto(id: "a", day: "2026-12-22", taskId: "pinch", state: .kept)
    let stored = try JSONEncoder().encode([StoredPhoto(photo)])
    let read = try JSONDecoder().decode([StoredPhoto].self, from: stored)
    #expect(read.compactMap(\.photo) == [photo])
}
