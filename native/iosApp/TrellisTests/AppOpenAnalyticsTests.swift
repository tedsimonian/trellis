import Foundation
import Shared
import Testing

@Test func appOpenCapturePostsTheVersionAndNamesNoGardener() throws {
    let http = RecordingHttp()
    let env = try PublicEnvKt.readPartialPublicEnv(
        source: [
            "POSTHOG_KEY": "phc_0000000000000000000000",
            "POSTHOG_HOST": "https://eu.i.posthog.com"
        ],
        origin: "a test"
    )
    let services = LiveServices(env: env, http: http, appVersion: "")
    let installation = AppOpenCaptureKt.mintInstallationId(
        epochMs: 1_704_067_200_000,
        draw: { KotlinDouble(double: 0) }
    )
    let recorded = AppOpenCaptureKt.recordAppOpen(
        services: services,
        capture: AppOpenCapture(
            version: "0.1.0-beta",
            surface: AppOpenCaptureKt.IOS_SURFACE,
            installation: installation,
            timestamp: "2026-12-26T02:00:00Z"
        )
    )
    #expect(recorded)
    #expect(http.requests.count == 1)
    #expect(http.requests.first?.url == "https://eu.i.posthog.com/batch/")
    let body = http.requests.first?.body ?? ""
    #expect(body.contains("\"event\":\"app.opened\""))
    #expect(body.contains("\"$app_version\":\"0.1.0-beta\""))
    #expect(body.contains("\"surface\":\"ios\""))
    #expect(body.contains("\"$process_person_profile\":false"))
    #expect(!body.contains("clerk"))
    #expect(!body.contains("/flags"))
}

@Test func aReturnAfterTheAwayWaitIsANewOpen() {
    #expect(
        AppOpenCaptureKt.isNewAppOpen(
            leftForegroundAtMs: AppOpenCaptureKt.APP_OPEN_NEVER_LEFT_MS,
            nowMs: 10_000
        )
    )
    #expect(
        !AppOpenCaptureKt.isNewAppOpen(
            leftForegroundAtMs: 10_000,
            nowMs: 10_000 + AppOpenCaptureKt.NEW_APP_OPEN_AFTER_AWAY_MS - 1
        )
    )
    #expect(
        AppOpenCaptureKt.isNewAppOpen(
            leftForegroundAtMs: 10_000,
            nowMs: 10_000 + AppOpenCaptureKt.NEW_APP_OPEN_AFTER_AWAY_MS
        )
    )
}

private final class RecordingHttp: HttpCall {
    var requests: [HttpRequest] = []

    func send(request: HttpRequest) -> HttpResponse? {
        requests.append(request)
        return HttpResponse(status: 200, body: "")
    }
}
