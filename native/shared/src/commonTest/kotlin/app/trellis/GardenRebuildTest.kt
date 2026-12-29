package app.trellis

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

class GardenRebuildTest {
    @Test
    fun aRefusedPlantDoesNotHoldBackTheNextOne() {
        val http = ProductApi(refusedPlant = "climbing-beans")
        val saved = saveRebuildGarden(apiOver(http), "session-token", "0.1.0", listOf(DRAFT))
        assertFalse(saved)
        val plantings = http.requests.filter { it.url.endsWith("/garden/plantings") }
        assertEquals(2, plantings.size)
        assertTrue(plantings.last().body!!.contains("\"plant_id\":\"tomato\""))
    }

    @Test
    fun aSampleTaskAnswerStaysOnThePhone() {
        val http = ProductApi()
        assertFalse(recordRebuildAnswer(apiOver(http), "session-token", "0.1.0", markFor("cover-beans"), "done"))
        assertTrue(http.requests.isEmpty())
    }

    @Test
    fun anAnswerSentLaterCarriesNoInventedReason() {
        val http = ProductApi()
        val mark = markFor("0a6b101f-d15d-4849-94c6-b1a8f8aff7ee")
        assertTrue(recordRebuildAnswer(apiOver(http), "session-token", "0.1.0", mark, reason = null))
        assertTrue(
            http.requests
                .single()
                .body!!
                .contains("\"reason\":null"),
        )
    }

    private fun apiOver(http: HttpCall): ApiClient = ApiClient("https://trellis-api.example.vercel.app", http)

    private fun markFor(taskId: String): OfflineMark =
        OfflineMark(
            taskKey = taskId,
            occurredAt = "2026-12-29T03:00:00Z",
            answer = ANSWER_DECLINED,
            answeredOn = "2026-12-29",
            note = null,
            photoPath = null,
            synced = false,
        )

    private companion object {
        val DRAFT =
            SetupDraft(
                location =
                    GardenPlace(
                        label = "Seoul",
                        latitude = 37.57,
                        longitude = 126.98,
                        timezone = "Asia/Seoul",
                        country = "KR",
                        admin1 = null,
                        source = LOCATION_SOURCE_GPS,
                    ),
                exposure = EXPOSURE_INDOOR,
                plants = listOf(DraftPlant("climbing-beans", "Climbing beans"), DraftPlant("tomato", "Tomato")),
                container = DraftContainer("Pot", "round", "clay", null, null, null, null, null),
            )
    }
}

private class ProductApi(
    private val refusedPlant: String? = null,
) : HttpCall {
    val requests = mutableListOf<HttpRequest>()

    override fun send(request: HttpRequest): HttpResponse {
        requests += request
        val refused = refusedPlant != null && request.body.orEmpty().contains(refusedPlant)
        return HttpResponse(status = if (refused) 400 else 200, body = """{"id":"row-1","catalogue_version":"1"}""")
    }
}
