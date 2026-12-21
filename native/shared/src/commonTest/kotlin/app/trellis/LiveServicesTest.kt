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
        assertEquals("/api/identity", http.requests.last().url.substringAfter("example.vercel.app"))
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
}

private class RecordingHttp : HttpCall {
    val requests = mutableListOf<HttpRequest>()

    override fun send(request: HttpRequest): HttpResponse {
        requests += request
        return HttpResponse(status = 200, body = "")
    }
}
