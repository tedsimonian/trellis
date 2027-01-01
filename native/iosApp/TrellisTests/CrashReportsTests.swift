import Foundation
import Sentry
import Shared
import Testing
@testable import Trellis

private let testLatitude = 12.345
private let testLongitude = -67.891
private let gardenerValues = [
    "12.345", "67.891", "Testville", "someone@example.com", "secret-token", "latitude=", "name="
]
private let lookupURLs: Set = [
    "https://api.open-meteo.com/v1/forecast", "https://geocoding-api.open-meteo.com/v1/search"
]
private let releaseUnderTest = "0.0.0-test"

@MainActor @Suite(.serialized) final class CrashReportsTests {
    private let caught = CaughtEvents()

    /// Starts the real crash reporter with the app's settings. The last step reads each event after the
    /// app has cleaned it and then drops it, and the DSN names no real host, so nothing is sent. Off the
    /// main actor, the reporter starts watching requests late and can miss the first one.
    init() {
        URLProtocol.registerClass(StubbedOpenMeteo.self)
        SentrySDK.close()
        SentrySDK.start { [caught] options in
            options.dsn = "https://public@crash-reports.invalid/1"
            options.tracesSampleRate = 1
            configureIosCrashReports(options, release: releaseUnderTest)
            let cleaned = options.beforeSend
            options.beforeSend = { event in
                if let event = cleaned?(event) { caught.add(event) }
                return nil
            }
        }
        SentrySDK.configureScope { $0.clearBreadcrumbs() }
    }

    @Test func placeLookupsLeaveNoPlaceInALaterReport() async throws {
        let transaction = SentrySDK.startTransaction(name: "weather", operation: "test", bindToScope: true)
        await lookUpPlace(status: 200)
        transaction.finish()
        SentrySDK.capture(error: NSError(
            domain: "Lookup",
            code: 1,
            userInfo: [NSLocalizedDescriptionKey: "No weather for Testville at 12.345, -67.891"]
        ))

        let report = try await caught.first(ofType: "Lookup")
        let requests = (report.breadcrumbs ?? []).filter { $0.category == "http" }
        #expect(Set(requests.compactMap { $0.data?["url"] as? String }) == lookupURLs)
        #expect(requests.allSatisfy { $0.data?["status_code"] as? Int == 200 })
        try expectNoGardenerValues()
    }

    @Test func failedLookupsAreReportedWithoutTheirQueries() async throws {
        await lookUpPlace(status: 500)

        let reports = try await caught.first(lookupURLs.count, ofType: "HTTPClientError")
        #expect(Set(reports.compactMap { $0.request?.url }) == lookupURLs)
        #expect(reports.allSatisfy { $0.request?.queryString == nil })
        #expect(reports.allSatisfy { $0.exceptions?.first?.value == "HTTP Client Error with status code: 500" })
        try expectNoGardenerValues()
    }

    @Test func wordsFromTheScreenAndTheAccountAreRemoved() async throws {
        let touch = Breadcrumb(level: .info, category: "touch")
        touch.message = "Testville"
        touch.data = ["view": "<UILabel: text = 'Testville'>", "title": "someone@example.com"]
        SentrySDK.addBreadcrumb(touch)
        SentrySDK.capture(message: "Sign in failed for someone@example.com with secret-token") { scope in
            scope.setUser(User(userId: "phone"))
            scope.setExtra(value: "Testville", key: "search")
            scope.setContext(value: ["name": "Testville"], key: "garden")
        }

        let report = try await caught.first()
        #expect(report.user?.userId == "phone")
        #expect(report.releaseName == releaseUnderTest)
        #expect(report.environment == "development")
        try expectNoGardenerValues()
    }

    /// Sends the app's own place search and weather request, the two that carry a gardener's place.
    private func lookUpPlace(status: Int) async {
        StubbedOpenMeteo.status = status
        await Task.detached {
            let lookup = PlaceLookup(http: PlatformHttp_iosKt.platformHttpCall())
            _ = lookup.search(name: "Testville")
            _ = lookup.timezoneAt(latitude: testLatitude, longitude: testLongitude)
        }.value
    }

    private func expectNoGardenerValues() throws {
        for event in caught.all {
            #expect(event.type == nil)
            let sent = try JSONSerialization.data(withJSONObject: event.serialize())
            let text = String(data: sent, encoding: .utf8) ?? ""
            for value in gardenerValues {
                #expect(!text.contains(value), "\(value) is in the report")
            }
        }
    }
}

private final class CaughtEvents: @unchecked Sendable {
    private let lock = NSLock()
    private var events: [Event] = []

    var all: [Event] { lock.withLock { events } }

    func add(_ event: Event) {
        lock.withLock { events.append(event) }
    }

    func first(ofType type: String? = nil) async throws -> Event {
        try #require(await first(1, ofType: type).first)
    }

    func first(_ count: Int, ofType type: String?) async throws -> [Event] {
        for _ in 0..<50 {
            let matches = all.filter { type == nil || $0.exceptions?.first?.type == type }
            if matches.count >= count { return matches }
            try await Task.sleep(for: .milliseconds(100))
        }
        return try #require(nil as [Event]?, "too few reports were made")
    }
}

private final class StubbedOpenMeteo: URLProtocol {
    nonisolated(unsafe) static var status = 200

    /// Answers the place and weather hosts inside the test, so no request leaves the phone.
    override static func canInit(with request: URLRequest) -> Bool {
        request.url?.host?.hasSuffix("open-meteo.com") ?? false
    }

    override static func canonicalRequest(for request: URLRequest) -> URLRequest { request }

    override func startLoading() {
        guard
            let url = request.url,
            let response = HTTPURLResponse(url: url, statusCode: Self.status, httpVersion: nil, headerFields: nil)
        else { return }
        client?.urlProtocol(self, didReceive: response, cacheStoragePolicy: .notAllowed)
        client?.urlProtocol(self, didLoad: Data("{}".utf8))
        client?.urlProtocolDidFinishLoading(self)
    }

    override func stopLoading() {}
}
