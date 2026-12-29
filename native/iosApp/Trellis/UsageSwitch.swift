import Foundation
import Shared

private let usageSharingKey = "trellis.sharing.usage-and-crashes"

private let crashReportsQueue = DispatchQueue(label: "trellis.crash-reports")

/**
 Keeps the usage and crash choice on this phone, apart from the garden and the session, so signing
 out or deleting the account leaves it as the gardener set it.
 */
final class UsageSwitch: UsageSharing {
    static let shared = UsageSwitch(defaults: .standard)

    private let defaults: UserDefaults

    init(defaults: UserDefaults) {
        self.defaults = defaults
    }

    func isOn() -> Bool {
        defaults.object(forKey: usageSharingKey) as? Bool ?? true
    }

    func turn(on: Bool) {
        defaults.set(on, forKey: usageSharingKey)
    }
}

/**
 Turns usage counts and crash reports on or off at once. Stopping Sentry can wait on a request
 already on its way, so it runs off the main thread, one change at a time.
 */
func changeUsageSharing(on: Bool) {
    guard UsageSwitch.shared.isOn() != on else { return }
    UsageSwitch.shared.turn(on: on)
    crashReportsQueue.async {
        if on {
            DispatchQueue.main.sync(execute: startIosCrashReports)
        } else {
            stopIosCrashReports()
        }
    }
}

/**
 The session Sentry sends through. Every request passes the usage switch first.
 */
func crashReportSession() -> URLSession {
    let configuration = URLSessionConfiguration.ephemeral
    configuration.protocolClasses = [CrashReportGate.self] + (configuration.protocolClasses ?? [])
    return URLSession(configuration: configuration)
}

/**
 Refuses a crash report request while the gardener shares no usage. The request fails on the phone
 before any connection opens.
 */
final class CrashReportGate: URLProtocol {
    override static func canInit(with request: URLRequest) -> Bool {
        !UsageSwitch.shared.isOn()
    }

    override static func canonicalRequest(for request: URLRequest) -> URLRequest {
        request
    }

    override func startLoading() {
        client?.urlProtocol(self, didFailWithError: URLError(.cancelled))
    }

    override func stopLoading() {}
}
