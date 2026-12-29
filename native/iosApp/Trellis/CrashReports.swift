import Foundation
import Sentry

private let iosSurface = "ios"

private let sentryCacheFolders = ["io.sentry", "SentryCrash"]

/**
 Starts crash reporting for the iPhone app. While the gardener shares no usage, Sentry never starts
 and any waiting report is deleted.
 */
func startIosCrashReports() {
    guard UsageSwitch.shared.isOn() else {
        deleteWaitingCrashReports()
        return
    }
    guard let release = iosRelease(), let dsn = iosCrashDsn() else { return }
    SentrySDK.start { options in
        options.dsn = dsn
        options.releaseName = release
        options.urlSession = crashReportSession()
        options.beforeSend = { event in
            event.releaseName = release
            event.tags = taggedIos(event.tags)
            return event
        }
    }
    SentrySDK.configureScope { scope in
        scope.setTag(value: iosSurface, key: "surface")
    }
}

/**
 Stops crash reporting and deletes every report still waiting on the phone. Turn the switch off
 first: closing Sentry sends what is waiting unless the switch already blocks it.
 */
func stopIosCrashReports() {
    SentrySDK.close()
    deleteWaitingCrashReports()
}

private func deleteWaitingCrashReports() {
    guard let caches = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask).first else { return }
    for folder in sentryCacheFolders {
        try? FileManager.default.removeItem(at: caches.appendingPathComponent(folder))
    }
}

private func iosRelease() -> String? {
    let value = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String
    guard let value, !value.isEmpty else { return nil }
    return value
}

private func iosCrashDsn() -> String? {
    if let fromPlist = publicEnvValue("SENTRY_DSN"), !fromPlist.isEmpty {
        return fromPlist
    }
    guard
        let url = Bundle.main.url(forResource: "CrashPublicDsn", withExtension: "txt"),
        let text = try? String(contentsOf: url, encoding: .utf8)
    else {
        return nil
    }
    let value = text.trimmingCharacters(in: .whitespacesAndNewlines)
    return value.isEmpty ? nil : value
}

private func publicEnvValue(_ key: String) -> String? {
    guard
        let url = Bundle.main.url(forResource: "GeneratedPublicEnv", withExtension: "plist"),
        let values = NSDictionary(contentsOf: url) as? [String: String]
    else {
        return nil
    }
    return values[key]
}

private func taggedIos(_ tags: [String: String]?) -> [String: String] {
    var next = tags ?? [:]
    next["surface"] = iosSurface
    return next
}
