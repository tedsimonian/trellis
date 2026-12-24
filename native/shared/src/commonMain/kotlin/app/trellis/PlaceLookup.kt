package app.trellis

const val GEOCODING_HOST = "https://geocoding-api.open-meteo.com"

const val FORECAST_HOST = "https://api.open-meteo.com"

const val PLACE_MATCH_LIMIT = 5

const val LOOKUP_TIMEOUT_MS = 10_000

class PlaceLookup(
    private val http: HttpCall,
) {
    /**
     * Looks up real places whose names match what the gardener typed. An empty list is no match.
     */
    fun search(name: String): List<GardenPlace>? {
        val url =
            "$GEOCODING_HOST/v1/search?name=${encodeQueryValue(name)}&count=$PLACE_MATCH_LIMIT"
        val response = http.send(HttpRequest("GET", url, timeoutMs = LOOKUP_TIMEOUT_MS)) ?: return null
        if (response.status !in 200..299) return null
        return placesFromSearch(response.body)
    }

    /**
     * Reads the IANA timezone at a coordinate, the same forecast probe the current app uses.
     */
    fun timezoneAt(
        latitude: Double,
        longitude: Double,
    ): String? {
        val url =
            "$FORECAST_HOST/v1/forecast?latitude=$latitude&longitude=$longitude&timezone=auto&forecast_days=1"
        val response = http.send(HttpRequest("GET", url, timeoutMs = LOOKUP_TIMEOUT_MS)) ?: return null
        if (response.status !in 200..299) return null
        return parseJson(response.body)?.asObject()?.stringField("timezone")
    }
}

internal fun placesFromSearch(body: String): List<GardenPlace>? {
    val fields = parseJson(body)?.asObject() ?: return null
    val results = fields.arrayField("results") ?: return emptyList()
    return results.mapNotNull { row -> placeFromGeocode(row) }
}

internal fun placeFromGeocode(row: JsonValue): GardenPlace? {
    val fields = row.asObject() ?: return null
    val name = fields.stringField("name") ?: return null
    val latitude = fields.numberField("latitude") ?: return null
    val longitude = fields.numberField("longitude") ?: return null
    val timezone = fields.stringField("timezone") ?: return null
    val country = fields.stringField("country_code") ?: return null
    val admin1 = fields.stringField("admin1")
    val label = if (admin1 == null) name else "$name, $admin1"
    return GardenPlace(
        label = label,
        latitude = latitude,
        longitude = longitude,
        timezone = timezone,
        country = country,
        admin1 = admin1,
        source = LOCATION_SOURCE_MANUAL,
    )
}
