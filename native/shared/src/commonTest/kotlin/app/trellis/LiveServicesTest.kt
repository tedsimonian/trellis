package app.trellis

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull
import kotlin.test.assertTrue

class LiveServicesTest {
    @Test
    fun missingConfigLeavesEveryLiveCallUncalled() {
        val http = RecordingHttp()
        val report = LiveServices(PartialPublicEnv(), http).connect()
        assertEquals(ServiceState.Unconfigured, report.supabase.state)
        assertEquals(ServiceState.Unconfigured, report.engine.state)
        assertEquals(ServiceState.Unconfigured, report.posthog.state)
        assertEquals(ServiceState.Unconfigured, report.api.state)
        assertTrue(http.requests.isEmpty())
    }

    @Test
    fun supabaseProbeNeedsNoKeyAndGardenReadsStayUncalledWithoutOne() {
        val http = RecordingHttp()
        val env =
            PartialPublicEnv(
                supabaseUrl = "https://aaaaaaaaaaaaaaaaaaaa.supabase.co",
            )
        val services = LiveServices(env, http)
        val report = services.connect()
        assertEquals(ServiceState.Reachable, report.supabase.state)
        assertEquals(1, http.requests.size)
        assertEquals("HEAD", http.requests.single().method)
        assertNull(services.supabase()!!.restGet("/rest/v1/gardens", "session-token"))
        assertEquals(1, http.requests.size)
    }

    @Test
    fun engineProbeRunsWithoutASecretAndDeletionWaitsForASession() {
        val http = RecordingHttp()
        val env = PartialPublicEnv(engineUrl = "https://trellis-engine.example.vercel.app")
        val services = LiveServices(env, http)
        val report = services.connect()
        assertEquals(ServiceState.Reachable, report.engine.state)
        assertEquals("GET", http.requests.single().method)
        assertNull(services.engine()!!.deleteSignInIdentity(null))
        assertEquals(1, http.requests.size)
        services.engine()!!.deleteSignInIdentity("session-token")
        assertEquals("DELETE", http.requests.last().method)
        assertEquals(
            "/api/identity",
            http.requests
                .last()
                .url
                .substringAfter("example.vercel.app"),
        )
    }

    @Test
    fun posthogCaptureStaysUncalledUntilAProductEvent() {
        val http = RecordingHttp()
        val env =
            PartialPublicEnv(
                posthogKey = "phc_0000000000000000000000",
                posthogHost = "https://eu.i.posthog.com",
            )
        val report = LiveServices(env, http).connect()
        assertEquals(ServiceState.Uncalled, report.posthog.state)
        assertTrue(http.requests.isEmpty())
    }

    @Test
    fun aProductEventCarriesTheAppVersion() {
        val http = RecordingHttp()
        val env =
            PartialPublicEnv(
                posthogKey = "phc_0000000000000000000000",
                posthogHost = "https://eu.i.posthog.com",
            )
        LiveServices(env, http).recordProductEvent(
            event = "app_opened",
            distinctId = "android-unsigned",
            appVersion = "0.1.0",
            extra = mapOf("surface" to "android"),
        )
        val body = http.requests.single().body ?: ""
        assertTrue(body.contains("\"event\":\"app_opened\""))
        assertTrue(body.contains("\"\$app_version\":\"0.1.0\""))
        assertTrue(
            http.requests
                .single()
                .url
                .endsWith("/batch/"),
        )
    }

    @Test
    fun aClerkSessionCanWriteAJournalAnswer() {
        val http = RecordingHttp(body = """{"id":"answer-1"}""")
        val env = PartialPublicEnv(apiUrl = "https://trellis-api.example.vercel.app")
        val answer =
            LiveServices(env, http).api()!!.send(
                method = "POST",
                path = "/journal/answers",
                accessToken = "clerk-session",
                body = """{"task_id":"task-1","outcome":"done"}""",
                appVersion = "0.1.0",
            )
        assertEquals(200, answer!!.status)
        assertEquals("POST", http.requests.single().method)
        assertEquals("0.1.0", http.requests.single().headers["X-App-Version"])
        assertEquals(
            "/journal/answers",
            http.requests
                .single()
                .url
                .substringAfter("example.vercel.app"),
        )
    }

    @Test
    fun flagsStayUncalledUntilASignedInSession() {
        val http = RecordingHttp()
        val env = PartialPublicEnv(apiUrl = "https://trellis-api.example.vercel.app")
        val services = LiveServices(env, http)
        val report = services.connect()
        assertEquals(ServiceState.Uncalled, report.api.state)
        assertTrue(http.requests.isEmpty())
        assertNull(services.api()!!.readFlags(null))
        assertEquals(0, http.requests.size)
    }

    @Test
    fun aSignedInSessionReadsFlagsFromTheProductApi() {
        val http =
            RecordingHttp(
                body = """{"flags":{"journal-copy":{"on":true,"variant":"test"}}}""",
            )
        val env = PartialPublicEnv(apiUrl = "https://trellis-api.example.vercel.app")
        val reading = LiveServices(env, http).api()!!.readFlags("session-token")
        assertEquals("GET", http.requests.single().method)
        assertEquals(
            "/flags",
            http.requests
                .single()
                .url
                .substringAfter("example.vercel.app"),
        )
        assertEquals(true, reading!!.isOn("journal-copy"))
        assertEquals("test", reading.variant("journal-copy"))
        assertEquals(false, reading.isOn("missing"))
    }

    @Test
    fun aClerkSessionReadsTheGardenFromTheProductApi() {
        val http = RecordingHttp(body = """{"spaces":[]}""")
        val env = PartialPublicEnv(apiUrl = "https://trellis-api.example.vercel.app")
        val answer = LiveServices(env, http).api()!!.readGarden("clerk-session-jwt")
        assertEquals("GET", http.requests.single().method)
        assertEquals(
            "/garden",
            http.requests
                .single()
                .url
                .substringAfter("example.vercel.app"),
        )
        assertEquals("Bearer clerk-session-jwt", http.requests.single().headers["Authorization"])
        assertEquals(200, answer!!.status)
        assertNull(LiveServices(env, http).api()!!.readGarden(null))
    }

    @Test
    fun aClerkSessionDeletesTheAccountThroughTheProductApi() {
        val http = RecordingHttp()
        val env = PartialPublicEnv(apiUrl = "https://trellis-api.example.vercel.app")
        LiveServices(env, http).api()!!.deleteAccount("clerk-session-jwt")
        assertEquals("DELETE", http.requests.single().method)
        assertEquals(
            "/account",
            http.requests
                .single()
                .url
                .substringAfter("example.vercel.app"),
        )
        assertEquals("Bearer clerk-session-jwt", http.requests.single().headers["Authorization"])
    }
}

private class RecordingHttp(
    private val body: String = "",
) : HttpCall {
    val requests = mutableListOf<HttpRequest>()

    override fun send(request: HttpRequest): HttpResponse {
        requests += request
        return HttpResponse(status = 200, body = body)
    }
}
