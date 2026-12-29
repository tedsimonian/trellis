import Foundation
import Sentry
import Testing
@testable import Trellis

private let sentryCachePath = "io.sentry"
private let settleTime = Duration.seconds(1)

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

/// Shares the crash report suite because Sentry is one object for the whole app, so these must never
/// run beside those tests.
extension CrashReportsTests {
    @Test func closingWhileOnSendsALastUsageRecord() async throws {
        try await openSessionAndWaitForItsRecord()
        let sentWhileOpen = CaughtRequests.count

        SentrySDK.close()

        try await CaughtRequests.wait(for: sentWhileOpen + 1)
    }

    @Test func turningSharingOffSendsNoLastRecordAndKeepsNone() async throws {
        defer { UsageSwitch.shared.turn(on: true) }
        try await openSessionAndWaitForItsRecord()
        let sentWhileOn = CaughtRequests.count

        UsageSwitch.shared.turn(on: false)
        stopIosCrashReports()
        try await Task.sleep(for: settleTime)

        #expect(CaughtRequests.count == sentWhileOn)
        let caches = try #require(FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask).first)
        #expect(!FileManager.default.fileExists(atPath: caches.appendingPathComponent(sentryCachePath).path))
    }

    /// Starts Sentry on the app's own gated session, with the network behind the gate replaced, so
    /// nothing leaves the phone.
    private func openSessionAndWaitForItsRecord() async throws {
        let configuration = crashReportSession().configuration
        configuration.protocolClasses?.insert(CaughtRequests.self, at: 1)
        SentrySDK.close()
        CaughtRequests.reset()
        SentrySDK.start { options in
            options.dsn = "https://public@crash-reports.invalid/1"
            options.enableAutoSessionTracking = false
            options.urlSession = URLSession(configuration: configuration)
        }
        SentrySDK.startSession()
        try await CaughtRequests.wait(for: 1)
    }
}

private final class CaughtRequests: URLProtocol {
    private static let lock = NSLock()
    nonisolated(unsafe) private static var caught = 0

    static var count: Int { lock.withLock { caught } }

    static func reset() {
        lock.withLock { caught = 0 }
    }

    static func wait(for expected: Int) async throws {
        for _ in 0..<50 where count < expected {
            try await Task.sleep(for: .milliseconds(100))
        }
        #expect(count >= expected)
    }

    override static func canInit(with request: URLRequest) -> Bool { true }

    override static func canonicalRequest(for request: URLRequest) -> URLRequest { request }

    override func startLoading() {
        Self.lock.withLock { Self.caught += 1 }
        guard
            let url = request.url,
            let response = HTTPURLResponse(url: url, statusCode: 200, httpVersion: nil, headerFields: nil)
        else { return }
        client?.urlProtocol(self, didReceive: response, cacheStoragePolicy: .notAllowed)
        client?.urlProtocol(self, didLoad: Data("{}".utf8))
        client?.urlProtocolDidFinishLoading(self)
    }

    override func stopLoading() {}
}
