import Foundation
import Shared

private let analyticsInstallationKey = "trellis.installation.v1"

func recordIosAppOpen() {
    guard let version = iosAppVersion(), !version.isEmpty else { return }
    let installation = iosInstallationId()
    let timestamp = iosAppOpenTimestamp()
    DispatchQueue.global(qos: .utility).async {
        let services = LiveServices(
            env: publicEnvFromBundle(),
            http: HttpCallKt.sharedHttpCall(),
            appVersion: installedAppVersion()
        )
        _ = AppOpenCaptureKt.recordAppOpen(
            services: services,
            capture: AppOpenCapture(
                version: version,
                surface: AppOpenCaptureKt.IOS_SURFACE,
                installation: installation,
                timestamp: timestamp
            ),
            sharing: UsageSwitch.shared
        )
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
