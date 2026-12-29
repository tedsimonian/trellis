package app.trellis

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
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
    fun aCapturedEventCarriesTheInstalledAppVersion() {
        val http = RecordingHttp()
        val env =
            PartialPublicEnv(
                posthogKey = "phc_0000000000000000000000",
                posthogHost = "https://eu.i.posthog.com",
            )
        val body =
            LiveServices(env, http, "0.1.0-beta")
                .posthog { true }!!
                .captureBody("""{"event":"app.opened","properties":{"distinct_id":"phone-1"}}""")
        val batch = parseJson(body)!!.asObject()!!
        val event = batch.arrayField("batch")!!.single().asObject()!!
        assertEquals("0.1.0-beta", event.objectField("properties")!!.stringField("\$app_version"))
        assertEquals("phone-1", event.objectField("properties")!!.stringField("distinct_id"))
        assertTrue(http.requests.isEmpty())
    }

    @Test
    fun thePublicCatalogueIsReadWithoutASession() {
        val http =
            RecordingHttp(
                body =
                    """{"catalogue_version":"unpublished","plants":[{"id":"basil","name":"Basil","advice_withheld":false,"place_needs":null}]}""",
            )
        val env = PartialPublicEnv(apiUrl = "https://trellis-api.example.vercel.app")
        val reading = LiveServices(env, http).api()!!.readCatalogue()
        assertEquals("GET", http.requests.single().method)
        assertEquals(
            "/catalogue",
            http.requests
                .single()
                .url
                .substringAfter("example.vercel.app"),
        )
        assertNull(http.requests.single().headers["Authorization"])
        assertEquals("unpublished", reading!!.catalogueVersion)
        assertEquals("Basil", reading.plants.single().name)
    }

    @Test
    fun aClientOpenedBeforeSharingWasTurnedOffSendsNothing() {
        val http = RecordingHttp()
        val env =
            PartialPublicEnv(
                posthogKey = "phc_0000000000000000000000",
                posthogHost = "https://eu.i.posthog.com",
            )
        var sharing = true
        val posthog = LiveServices(env, http).posthog { sharing }!!
        sharing = false
        assertNull(posthog.capture("{}"))
        assertTrue(http.requests.isEmpty())
        sharing = true
        posthog.capture("{}")
        assertEquals(1, http.requests.size)
    }

    @Test
    fun everyFlagIsOffWithoutARequestWhileSharingIsOff() {
        val http = RecordingHttp(body = """{"flags":{"journal-copy":{"on":true,"variant":"test"}}}""")
        val env = PartialPublicEnv(apiUrl = "https://trellis-api.example.vercel.app")
        val reading = LiveServices(env, http).api()!!.readFlags("session-token") { false }!!
        assertFalse(reading.isOn("journal-copy"))
        assertNull(reading.variant("journal-copy"))
        assertTrue(http.requests.isEmpty())
    }

    @Test
    fun flagsStayUncalledUntilASignedInSession() {
        val http = RecordingHttp()
        val env = PartialPublicEnv(apiUrl = "https://trellis-api.example.vercel.app")
        val services = LiveServices(env, http)
        val report = services.connect()
        assertEquals(ServiceState.Uncalled, report.api.state)
        assertTrue(http.requests.isEmpty())
        assertNull(services.api()!!.readFlags(null) { true })
        assertEquals(0, http.requests.size)
    }

    @Test
    fun aSignedInSessionReadsFlagsFromTheProductApi() {
        val http =
            RecordingHttp(
                body = """{"flags":{"journal-copy":{"on":true,"variant":"test"}}}""",
            )
        val env = PartialPublicEnv(apiUrl = "https://trellis-api.example.vercel.app")
        val reading = LiveServices(env, http).api()!!.readFlags("session-token") { true }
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
    fun aSupabaseSessionReadsTheGardenFromTheProductApi() {
        val http = RecordingHttp(body = """{"spaces":[]}""")
        val env = PartialPublicEnv(apiUrl = "https://trellis-api.example.vercel.app")
        val answer = LiveServices(env, http).api()!!.readGarden("supabase-access")
        assertEquals("GET", http.requests.single().method)
        assertEquals(
            "/garden",
            http.requests
                .single()
                .url
                .substringAfter("example.vercel.app"),
        )
        assertEquals("Bearer supabase-access", http.requests.single().headers["Authorization"])
        assertEquals(200, answer!!.status)
        assertNull(LiveServices(env, http).api()!!.readGarden(null))
    }

    @Test
    fun aSupabaseSessionDeletesTheAccountThroughTheProductApi() {
        val http = RecordingHttp()
        val env = PartialPublicEnv(apiUrl = "https://trellis-api.example.vercel.app")
        LiveServices(env, http).api()!!.deleteAccount("supabase-access")
        assertEquals("DELETE", http.requests.single().method)
        assertEquals(
            "/account",
            http.requests
                .single()
                .url
                .substringAfter("example.vercel.app"),
        )
        assertEquals("Bearer supabase-access", http.requests.single().headers["Authorization"])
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
