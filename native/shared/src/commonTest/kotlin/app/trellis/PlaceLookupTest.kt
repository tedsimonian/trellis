package app.trellis

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class PlaceLookupTest {
    @Test
    fun typedPlacesComeFromTheOpenMeteoLookup() {
        val http = PlaceHttp()
        val matches = PlaceLookup(http).search("Nairobi")
        assertEquals("Nairobi, Nairobi", matches!!.single().label)
        assertEquals(LOCATION_SOURCE_MANUAL, matches.single().source)
        assertTrue(
            http.requests
                .single()
                .url
                .startsWith("$GEOCODING_HOST/v1/search"),
        )
    }

    @Test
    fun weatherWordPrefersRainWhenTheDayIsWet() {
        assertEquals(WEATHER_RAINY, weatherWordFrom(0, 1.2))
        assertEquals(WEATHER_FOGGY, weatherWordFrom(45, 0.0))
        assertEquals(WEATHER_SUNNY, weatherWordFrom(0, 0.0))
        assertEquals(WEATHER_OVERCAST, weatherWordFrom(3, 0.0))
    }
}

private class PlaceHttp : HttpCall {
    val requests = mutableListOf<HttpRequest>()

    override fun send(request: HttpRequest): HttpResponse {
        requests += request
        return HttpResponse(
            status = 200,
            body =
                """
                {"results":[{
                  "name":"Nairobi",
                  "latitude":-1.29,
                  "longitude":36.82,
                  "timezone":"Africa/Nairobi",
                  "country_code":"KE",
                  "admin1":"Nairobi"
                }]}
                """.trimIndent(),
        )
    }
}
