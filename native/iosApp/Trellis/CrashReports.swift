import Foundation
import Sentry
import Shared

private let iosSurface = "ios"
private let transactionEventType = "transaction"
private let addressKey = "url"

#if DEBUG
private let isDebugBuild = true
#else
private let isDebugBuild = false
#endif

func startIosCrashReports() {
    guard let release = iosRelease(), let dsn = iosCrashDsn() else { return }
    SentrySDK.start { options in
        options.dsn = dsn
        configureIosCrashReports(options, release: release)
    }
    SentrySDK.configureScope { scope in
        scope.setTag(value: iosSurface, key: "surface")
    }
}

/// Puts the ios surface and the shipped version on every event, and keeps a gardener's place, search,
/// email and tokens out of it. Performance traces carry web addresses too, so none is sent.
func configureIosCrashReports(_ options: Options, release: String) {
    options.releaseName = release
    options.environment = CrashReportPrivacyKt.crashReportEnvironment(isDebugBuild: isDebugBuild)
    options.beforeBreadcrumb = privateBreadcrumb
    options.beforeSend = { event in
        guard event.type != transactionEventType else { return nil }
        removeGardenerValues(from: event)
        event.releaseName = release
        event.tags = taggedIos(event.tags)
        return event
    }
}

private func removeGardenerValues(from event: Event) {
    event.message = event.message.map {
        SentryMessage(formatted: CrashReportPrivacyKt.crashReportErrorText(text: $0.formatted))
    }
    for exception in event.exceptions ?? [] {
        exception.value = CrashReportPrivacyKt.crashReportErrorText(text: exception.value)
        exception.mechanism?.desc = nil
        exception.mechanism?.data = nil
    }
    event.breadcrumbs = event.breadcrumbs?.map(privateBreadcrumb)
    event.request = event.request.map(privateRequest)
    event.context = event.context?.filter { CrashReportPrivacyKt.CRASH_REPORT_CONTEXTS.contains($0.key) }
    event.user = event.user?.userId.map(User.init(userId:))
    event.extra = nil
}

/// Keeps the kind of step and its safe details. The message and the other details can hold words
/// from the screen.
private func privateBreadcrumb(_ breadcrumb: Breadcrumb) -> Breadcrumb {
    breadcrumb.message = nil
    var details = breadcrumb.data?.filter { CrashReportPrivacyKt.CRASH_REPORT_BREADCRUMB_KEYS.contains($0.key) }
    if let address = details?[addressKey] {
        details?[addressKey] = CrashReportPrivacyKt.crashReportUrl(address: String(describing: address))
    }
    breadcrumb.data = details
    return breadcrumb
}

private func privateRequest(_ request: SentryRequest) -> SentryRequest {
    let kept = SentryRequest()
    kept.method = request.method
    kept.bodySize = request.bodySize
    kept.url = request.url.map(CrashReportPrivacyKt.crashReportUrl(address:))
    return kept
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
