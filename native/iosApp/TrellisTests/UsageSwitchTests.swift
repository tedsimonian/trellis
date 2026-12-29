import Foundation
import Testing
@testable import Trellis

private let sentryCachePath = "io.sentry"

private let unreachableReport = "https://sentry.invalid/api/1/envelope/"

@Test func sharingIsOnUntilTheGardenerTurnsItOff() throws {
    let suite = "trellis.tests.usage-switch"
    let defaults = try #require(UserDefaults(suiteName: suite))
    defaults.removePersistentDomain(forName: suite)
    defer { defaults.removePersistentDomain(forName: suite) }

    #expect(UsageSwitch(defaults: defaults).isOn())
    UsageSwitch(defaults: defaults).turn(on: false)
    #expect(!UsageSwitch(defaults: defaults).isOn())
    UsageSwitch(defaults: defaults).turn(on: true)
    #expect(UsageSwitch(defaults: defaults).isOn())
}

@Test func turningSharingOffDeletesWaitingReportsAndRefusesNewOnes() async throws {
    defer { changeUsageSharing(on: true) }
    try await expectSentryCache(exists: true)

    changeUsageSharing(on: false)
    try await expectSentryCache(exists: false)
    #expect(await crashReportError() == .cancelled)

    changeUsageSharing(on: true)
    try await expectSentryCache(exists: true)
    #expect(await crashReportError() != .cancelled)
}

private func crashReportError() async -> URLError.Code? {
    guard let url = URL(string: unreachableReport) else { return nil }
    do {
        _ = try await crashReportSession().data(from: url)
        return nil
    } catch {
        return (error as? URLError)?.code
    }
}

private func expectSentryCache(exists: Bool) async throws {
    let caches = try #require(FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask).first)
    let folder = caches.appendingPathComponent(sentryCachePath)
    let deadline = ContinuousClock.now + .seconds(10)
    while FileManager.default.fileExists(atPath: folder.path) != exists, ContinuousClock.now < deadline {
        try await Task.sleep(for: .milliseconds(50))
    }
    #expect(FileManager.default.fileExists(atPath: folder.path) == exists)
}
