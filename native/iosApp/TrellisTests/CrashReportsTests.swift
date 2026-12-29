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
private let forecastURL = "https://api.open-meteo.com/v1/forecast"
private let releaseUnderTest = "0.0.0-test"

@MainActor @Suite(.serialized) final class CrashReportsTests {
    private let caught = CaughtEvents()

    /// Starts the real crash reporter with the app's settings. The last step reads each event after the
    /// app has cleaned it and then drops it, and the DSN names no real host, so nothing is sent. Off the
    /// main actor, the reporter starts watching requests late and can miss the first one.
    init() {
        URLProtocol.registerClass(StubbedWeather.self)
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

    @Test func aWeatherRequestLeavesNoPlaceInALaterReport() async throws {
        let transaction = SentrySDK.startTransaction(name: "weather", operation: "test", bindToScope: true)
        await askForWeather(status: 200)
        transaction.finish()
        SentrySDK.capture(error: NSError(
            domain: "Lookup",
            code: 1,
            userInfo: [NSLocalizedDescriptionKey: "No weather for Testville at 12.345, -67.891"]
        ))

        let report = try await caught.first(ofType: "Lookup")
        let request = try #require(report.breadcrumbs?.first { $0.category == "http" })
        #expect(request.data?["url"] as? String == forecastURL)
        #expect(request.data?["status_code"] as? Int == 200)
        try expectNoGardenerValues()
    }

    @Test func aFailedRequestIsReportedWithoutItsQuery() async throws {
        await askForWeather(status: 500)

        let report = try await caught.first(ofType: "HTTPClientError")
        #expect(report.request?.url == forecastURL)
        #expect(report.request?.queryString == nil)
        #expect(report.exceptions?.first?.value == "HTTP Client Error with status code: 500")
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
        try expectNoGardenerValues()
    }

    private func askForWeather(status: Int) async {
        StubbedWeather.status = status
        _ = await Task.detached {
            PlaceLookup(http: PlatformHttp_iosKt.platformHttpCall())
                .timezoneAt(latitude: testLatitude, longitude: testLongitude)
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
        for _ in 0..<50 {
            if let event = all.first(where: { type == nil || $0.exceptions?.first?.type == type }) { return event }
            try await Task.sleep(for: .milliseconds(100))
        }
        return try #require(nil as Event?, "no report was made")
    }
}

private final class StubbedWeather: URLProtocol {
    nonisolated(unsafe) static var status = 200

    /// Answers the weather host inside the test, so no request leaves the phone.
    override static func canInit(with request: URLRequest) -> Bool {
        request.url?.host == "api.open-meteo.com"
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
