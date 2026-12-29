import Foundation
import Shared

private let analyticsInstallationKey = "trellis.installation.v1"

private let pendingAppOpensKey = "trellis.app-open.pending.v1"

private var iosAppInForeground = false

private var iosAppLeftForegroundAtMs = AppOpenCaptureKt.APP_OPEN_NEVER_LEFT_MS

private let iosAppOpenSendQueue = DispatchQueue(label: "trellis.app-open")

func iosAppCameToFront() {
    let nowMs = Int64(Date().timeIntervalSince1970 * 1000)
    if iosAppInForeground {
        return
    }
    if AppOpenCaptureKt.isNewAppOpen(
        leftForegroundAtMs: iosAppLeftForegroundAtMs,
        nowMs: nowMs
    ) {
        recordIosAppOpen()
    } else {
        flushIosAppOpens()
    }
    iosAppInForeground = true
}

func iosAppLeftFront() {
    iosAppInForeground = false
    iosAppLeftForegroundAtMs = Int64(Date().timeIntervalSince1970 * 1000)
}

func recordIosAppOpen() {
    guard let version = iosAppVersion(), !version.isEmpty else { return }
    let capture = AppOpenCapture(
        version: version,
        surface: AppOpenCaptureKt.IOS_SURFACE,
        installation: iosInstallationId(),
        timestamp: iosAppOpenTimestamp()
    )
    sendIosAppOpens(capture: capture, newOpen: true)
}

func flushIosAppOpens() {
    sendIosAppOpens(capture: nil, newOpen: false)
}

private func sendIosAppOpens(
    capture: AppOpenCapture?,
    newOpen: Bool
) {
    iosAppOpenSendQueue.async {
        let services = LiveServices(
            env: publicEnvFromBundle(),
            http: HttpCallKt.sharedHttpCall(),
            appVersion: installedAppVersion()
        )
        var pending = AppOpenCaptureKt.sendPendingAppOpens(
            services: services,
            pending: readPendingIosAppOpens()
        )
        if newOpen, let capture, services.posthog() != nil {
            let sent = AppOpenCaptureKt.recordAppOpen(services: services, capture: capture)
            if !sent {
                pending = AppOpenCaptureKt.rememberPendingAppOpen(
                    pending: pending,
                    capture: capture
                )
            }
        }
        writePendingIosAppOpens(pending)
    }
}

private func iosAppVersion() -> String? {
    let value = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String
    guard let value, !value.isEmpty else { return nil }
    return value
}

private func iosInstallationId() -> String {
    let stored = AppOpenCaptureKt.installationIdFrom(
        raw: UserDefaults.standard.string(forKey: analyticsInstallationKey)
    )
    if let stored {
        return stored
    }
    let minted = AppOpenCaptureKt.mintInstallationId(
        epochMs: Int64(Date().timeIntervalSince1970 * 1000),
        draw: { KotlinDouble(double: Double.random(in: 0..<1)) }
    )
    UserDefaults.standard.set(minted, forKey: analyticsInstallationKey)
    return minted
}

private func iosAppOpenTimestamp() -> String {
    ISO8601DateFormatter().string(from: Date())
}

private func readPendingIosAppOpens() -> [AppOpenCapture] {
    AppOpenCaptureKt.pendingAppOpensFrom(
        raw: UserDefaults.standard.string(forKey: pendingAppOpensKey)
    )
}

private func writePendingIosAppOpens(_ pending: [AppOpenCapture]) {
    UserDefaults.standard.set(
        AppOpenCaptureKt.pendingAppOpensJson(captures: pending),
        forKey: pendingAppOpensKey
    )
}
