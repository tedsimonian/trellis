package app.trellis

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue

class AppOpenCaptureTest {
    @Test
    fun aMintedInstallationIdKeepsItsShape() {
        val minted = mintInstallationId(1_704_067_200_000L) { 0.0 }
        assertEquals(minted, installationIdFrom(minted))
        assertNull(installationIdFrom("gardener@example.com"))
        assertNull(installationIdFrom("clerk-user-id"))
    }

    @Test
    fun appOpenNamesTheVersionAndBuildsNoPerson() {
        val json = appOpenEventJson(sampleCapture())
        assertTrue(json.contains("\"event\":\"app.opened\""))
        assertTrue(json.contains("\"\$app_version\":\"0.1.0-beta\""))
        assertTrue(json.contains("\"surface\":\"android\""))
        assertTrue(json.contains("\"\$process_person_profile\":false"))
        assertTrue(json.contains("\"\$geoip_disable\":true"))
        assertFalse(json.contains("email"))
        assertFalse(json.contains("userId"))
        assertFalse(json.contains("clerk"))
        assertFalse(json.contains("\$feature/"))
    }

    @Test
    fun recordAppOpenPostsTheVersionedEvent() {
        val http = AppOpenRecordingHttp()
        val services =
            LiveServices(
                PartialPublicEnv(
                    posthogKey = "phc_0000000000000000000000",
                    posthogHost = "https://eu.i.posthog.com",
                ),
                http,
            )
        assertTrue(recordAppOpen(services, sampleCapture()))
        val request = http.requests.single()
        assertEquals("POST", request.method)
        assertEquals("https://eu.i.posthog.com/batch/", request.url)
        val body = assertNotNull(request.body)
        assertTrue(body.contains("\"api_key\":\"phc_0000000000000000000000\""))
        assertTrue(body.contains("\"event\":\"app.opened\""))
        assertTrue(body.contains("\"\$app_version\":\"0.1.0-beta\""))
        assertFalse(body.contains("/flags"))
    }

    @Test
    fun recordAppOpenSendsNothingWithoutPostHog() {
        val http = AppOpenRecordingHttp()
        assertFalse(recordAppOpen(LiveServices(PartialPublicEnv(), http), sampleCapture()))
        assertTrue(http.requests.isEmpty())
    }

    @Test
    fun recordAppOpenSendsNothingWithoutAVersion() {
        val http = AppOpenRecordingHttp()
        val services =
            LiveServices(
                PartialPublicEnv(
                    posthogKey = "phc_0000000000000000000000",
                    posthogHost = "https://eu.i.posthog.com",
                ),
                http,
            )
        assertFalse(recordAppOpen(services, sampleCapture().copy(version = "")))
        assertTrue(http.requests.isEmpty())
    }

    @Test
    fun aReturnAfterTheAwayWaitIsANewOpen() {
        assertTrue(isNewAppOpen(leftForegroundAtMs = APP_OPEN_NEVER_LEFT_MS, nowMs = 10_000L))
        assertFalse(
            isNewAppOpen(
                leftForegroundAtMs = 10_000L,
                nowMs = 10_000L + NEW_APP_OPEN_AFTER_AWAY_MS - 1,
            ),
        )
        assertTrue(
            isNewAppOpen(
                leftForegroundAtMs = 10_000L,
                nowMs = 10_000L + NEW_APP_OPEN_AFTER_AWAY_MS,
            ),
        )
    }

    @Test
    fun aMissedOpenIsKeptOnceAndSentLater() {
        val held = rememberPendingAppOpen(emptyList(), sampleCapture())
        assertEquals(held, rememberPendingAppOpen(held, sampleCapture()))
        assertEquals(held, pendingAppOpensFrom(pendingAppOpensJson(held)))
        val failing = AppOpenFailingHttp()
        val services =
            LiveServices(
                PartialPublicEnv(
                    posthogKey = "phc_0000000000000000000000",
                    posthogHost = "https://eu.i.posthog.com",
                ),
                failing,
            )
        assertEquals(held, sendPendingAppOpens(services, held))
        val http = AppOpenRecordingHttp()
        val online =
            LiveServices(
                PartialPublicEnv(
                    posthogKey = "phc_0000000000000000000000",
                    posthogHost = "https://eu.i.posthog.com",
                ),
                http,
            )
        assertTrue(sendPendingAppOpens(online, held).isEmpty())
        assertEquals(1, http.requests.size)
    }

    @Test
    fun recordAppOpenRefusesAGardenerIdentityAsTheInstallation() {
        val http = AppOpenRecordingHttp()
        val services =
            LiveServices(
                PartialPublicEnv(
                    posthogKey = "phc_0000000000000000000000",
                    posthogHost = "https://eu.i.posthog.com",
                ),
                http,
            )
        assertFalse(
            recordAppOpen(services, sampleCapture().copy(installation = "user_2abcClerkIdentity")),
        )
        assertTrue(http.requests.isEmpty())
    }
}

private fun sampleCapture(): AppOpenCapture =
    AppOpenCapture(
        version = "0.1.0-beta",
        surface = ANDROID_SURFACE,
        installation = mintInstallationId(1_704_067_200_000L) { 0.0 },
        timestamp = "2026-12-26T02:00:00Z",
    )

private class AppOpenRecordingHttp : HttpCall {
    val requests = mutableListOf<HttpRequest>()

    override fun send(request: HttpRequest): HttpResponse {
        requests += request
        return HttpResponse(status = 200, body = "")
    }
}

private class AppOpenFailingHttp : HttpCall {
    override fun send(request: HttpRequest): HttpResponse? = null
}
