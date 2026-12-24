package app.trellis

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull
import kotlin.test.assertTrue

class GardenAccountTest {
    @Test
    fun gardenReadsStayUncalledWithoutASession() {
        val http = RecordingAccountHttp()
        val account = GardenAccount(supabase(http), session = null)
        assertEquals(GardenRead.SignedOut, account.readGarden())
        assertNull(account.createGarden("""{"space":{}}"""))
        assertTrue(http.requests.isEmpty())
    }

    @Test
    fun createGardenSendsOnceAndNamesTheMintingRpc() {
        val http = RecordingAccountHttp()
        val account = GardenAccount(supabase(http), sampleSession())
        account.createGarden("""{"space":{"key":"s1"}}""")
        assertEquals(1, http.requests.size)
        assertEquals("POST", http.requests.single().method)
        assertTrue(
            http.requests
                .single()
                .url
                .endsWith("/rest/v1/rpc/create_garden"),
        )
        assertTrue(
            http.requests
                .single()
                .body!!
                .contains("p_garden"),
        )
    }

    @Test
    fun aHeldGardenKeepsAbsentSunHours() {
        val http = GardenReadHttp()
        val held = GardenAccount(supabase(http), sampleSession()).readGarden()
        assertTrue(held is GardenRead.Held)
        val garden = held.garden
        assertNull(garden.spaces.single().sunHoursEstimate)
        assertEquals("Backyard", garden.spaces.single().name)
    }

    @Test
    fun signInWithIdTokenPostsTheProviderAndToken() {
        val http = RecordingAccountHttp()
        supabase(http).signInWithIdToken(SignInProvider.Apple, "apple-id-token")
        val request = http.requests.single()
        assertTrue(request.url.contains("grant_type=id_token"))
        val body = request.body ?: error("sign-in sent no body")
        assertTrue(body.contains("\"provider\":\"apple\""))
        assertTrue(body.contains("apple-id-token"))
    }
}

private fun supabase(http: HttpCall): SupabaseClient =
    SupabaseClient(
        url = "https://aaaaaaaaaaaaaaaaaaaa.supabase.co",
        publishableKey = "sb_publishable_test",
        http = http,
    )

private class RecordingAccountHttp : HttpCall {
    val requests = mutableListOf<HttpRequest>()

    override fun send(request: HttpRequest): HttpResponse {
        requests += request
        return HttpResponse(status = 200, body = "{}")
    }
}

private class GardenReadHttp : HttpCall {
    override fun send(request: HttpRequest): HttpResponse {
        val body =
            when {
                request.url.contains("garden_spaces") -> SPACE_READ
                request.url.contains("greenhouse_profiles") -> "[]"
                request.url.contains("profiles") -> "[]"
                else -> "[]"
            }
        return HttpResponse(status = 200, body = body)
    }
}

private const val SPACE_READ =
    """
    [{
      "id":"space-1",
      "name":"Backyard",
      "exposure":"outdoor",
      "placement":"backyard",
      "sun_hours_estimate":null,
      "shade_level":"none",
      "grow_light":"none",
      "locations":{
        "label":"Nairobi, Kenya",
        "latitude":-1.29,
        "longitude":36.82,
        "timezone":"Africa/Nairobi",
        "country":"KE",
        "admin1":"Nairobi",
        "source":"manual",
        "climate_cell_key":"-1.29,36.82"
      },
      "containers":[],
      "plantings":[]
    }]
    """
