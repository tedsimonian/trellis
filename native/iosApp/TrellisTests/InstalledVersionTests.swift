import Foundation
import Testing
@testable import Trellis

@Test func settingsNamesTheInstalledVersion() throws {
    let bundle = try bundleShipping(version: "7.8.9")

    #expect(JournalCopy.versionLine(installedAppVersion(in: bundle)) == "Version 7.8.9")
}

private func bundleShipping(version: String) throws -> Bundle {
    let folder = FileManager.default.temporaryDirectory
        .appendingPathComponent(UUID().uuidString)
        .appendingPathExtension("bundle")
    try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    let info = ["CFBundleShortVersionString": version]
    let plist = try PropertyListSerialization.data(fromPropertyList: info, format: .xml, options: 0)
    try plist.write(to: folder.appendingPathComponent("Info.plist"))
    return try #require(Bundle(url: folder))
}
