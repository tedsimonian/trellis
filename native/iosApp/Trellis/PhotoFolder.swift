import Foundation
import ImageIO
import Shared
import UIKit

struct PhotoFolder: Sendable {
    let url: URL

    static func ofThisPhone() -> PhotoFolder {
        PhotoFolder(url: URL.applicationSupportDirectory.appending(path: "journal-photos"))
    }

    /**
     Copies a picked photo, upright and small enough to send, however large it was. The copy is drawn
     afresh as a JPEG, so the place it was taken stays behind and the API can read it. Returns false when the
     photo cannot be read or kept.
     */
    func keep(_ picked: Data, photoId: String) -> Bool {
        guard let source = CGImageSourceCreateWithData(picked as CFData, nil),
              let photo = drawnPhoto(from: source, longestSide: longestKeptSide),
              let jpeg = jpegThatFits(photo)
        else { return false }
        return write(jpeg, photoId: photoId)
    }

    func write(_ jpeg: Data, photoId: String) -> Bool {
        do {
            try FileManager.default.createDirectory(at: url, withIntermediateDirectories: true)
            try jpeg.write(to: file(photoId), options: .atomic)
            return true
        } catch {
            return false
        }
    }

    func file(_ photoId: String) -> URL {
        url.appending(path: JournalPhotoKt.photoFileName(photoId: photoId))
    }

    func data(_ photoId: String) -> Data? {
        try? Data(contentsOf: file(photoId))
    }

    func picture(_ photoId: String, longestSide: Int) -> UIImage? {
        guard let source = CGImageSourceCreateWithURL(file(photoId) as CFURL, nil) else { return nil }
        return drawnPhoto(from: source, longestSide: longestSide)
    }

    func delete(_ photoIds: [String]) {
        for photoId in photoIds {
            try? FileManager.default.removeItem(at: file(photoId))
        }
    }

    func keepOnly(_ photoIds: [String]) {
        let kept = Set(photoIds.map { JournalPhotoKt.photoFileName(photoId: $0) })
        let names = (try? FileManager.default.contentsOfDirectory(atPath: url.path)) ?? []
        for name in names where !kept.contains(name) {
            try? FileManager.default.removeItem(at: url.appending(path: name))
        }
    }
}

let longestKeptSide = 2048
private let percentInAWhole: CGFloat = 100

private func jpegThatFits(_ photo: UIImage) -> Data? {
    for quality in JournalPhotoKt.PHOTO_QUALITY_PERCENTS {
        let jpeg = photo.jpegData(compressionQuality: CGFloat(quality.intValue) / percentInAWhole)
        if let jpeg, JournalPhotoKt.photoFits(byteCount: Int32(jpeg.count)) { return jpeg }
    }
    return nil
}

private func drawnPhoto(from source: CGImageSource, longestSide: Int) -> UIImage? {
    let options: [CFString: Any] = [
        kCGImageSourceCreateThumbnailFromImageAlways: true,
        kCGImageSourceCreateThumbnailWithTransform: true,
        kCGImageSourceThumbnailMaxPixelSize: longestSide
    ]
    return CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary).map { UIImage(cgImage: $0) }
}
