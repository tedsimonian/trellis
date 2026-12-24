package app.trellis.android.garden

import app.trellis.HttpCall
import app.trellis.HttpRequest
import org.json.JSONObject
import java.net.URLEncoder

private const val GEOCODING_HOST = "https://geocoding-api.open-meteo.com"
private const val FORECAST_HOST = "https://api.open-meteo.com"
private const val LOOKUP_TIMEOUT_MS = 10_000
private const val MATCH_LIMIT = 5

class OpenMeteoPlaceLookup(
    private val http: HttpCall,
) : PlaceLookup {
    override fun search(typed: String): List<Place> {
        val query = typed.trim()
        if (query.isEmpty()) return emptyList()
        val encoded = URLEncoder.encode(query, Charsets.UTF_8.name())
        val url = "$GEOCODING_HOST/v1/search?name=$encoded&count=$MATCH_LIMIT"
        val answer = http.send(HttpRequest(method = "GET", url = url, timeoutMs = LOOKUP_TIMEOUT_MS))
        if (answer == null || answer.status >= 400) return emptyList()
        return placesFromSearch(answer.body)
    }

    override fun fromCoordinates(
        latitude: Double,
        longitude: Double,
    ): Place? {
        val url =
            "$FORECAST_HOST/v1/forecast?latitude=$latitude&longitude=$longitude" +
                "&timezone=auto&forecast_days=1"
        val answer = http.send(HttpRequest(method = "GET", url = url, timeoutMs = LOOKUP_TIMEOUT_MS))
        if (answer == null || answer.status >= 400) return null
        val timezone = JSONObject(answer.body).optString("timezone").ifEmpty { null }
        return Place(
            name = "This place",
            region = "",
            latitude = latitude,
            longitude = longitude,
            timezone = timezone,
        )
    }
}

class OpenMeteoForecast(
    private val http: HttpCall,
) : ForecastReader {
    override fun today(place: Place): WeatherReading? {
        val latitude = place.latitude ?: return null
        val longitude = place.longitude ?: return null
        val url =
            "$FORECAST_HOST/v1/forecast?latitude=$latitude&longitude=$longitude" +
                "&current=temperature_2m,weather_code&timezone=auto"
        val answer = http.send(HttpRequest(method = "GET", url = url, timeoutMs = LOOKUP_TIMEOUT_MS))
        if (answer == null || answer.status >= 400) return null
        return weatherFromForecast(answer.body)
    }
}

internal fun placesFromSearch(body: String): List<Place> {
    val results = JSONObject(body).optJSONArray("results") ?: return emptyList()
    val places = mutableListOf<Place>()
    for (index in 0 until results.length()) {
        val match = results.optJSONObject(index) ?: continue
        val name = match.optString("name")
        if (name.isEmpty()) continue
        val admin = match.optString("admin1")
        places +=
            Place(
                name = name,
                region = admin,
                latitude = match.optDouble("latitude"),
                longitude = match.optDouble("longitude"),
                timezone = match.optString("timezone").ifEmpty { null },
                country = match.optString("country_code").ifEmpty { null },
            )
    }
    return places
}

internal fun weatherFromForecast(body: String): WeatherReading? {
    val current = JSONObject(body).optJSONObject("current") ?: return null
    if (!current.has("temperature_2m") || !current.has("weather_code")) return null
    val celsius = current.optDouble("temperature_2m").toInt()
    val kind = weatherKind(current.optInt("weather_code"))
    return WeatherReading(word = weatherWord(kind), celsius = celsius, kind = kind)
}

internal fun weatherKind(code: Int): WeatherKind =
    when (code) {
        0 -> WeatherKind.Sunny
        1, 2 -> WeatherKind.Clear
        3 -> WeatherKind.Overcast
        45, 48 -> WeatherKind.Foggy
        in 51..67, in 80..82, in 95..99 -> WeatherKind.Rainy
        in 71..77, 85, 86 -> WeatherKind.Overcast
        else -> WeatherKind.Overcast
    }

internal fun weatherWord(kind: WeatherKind): String =
    when (kind) {
        WeatherKind.Sunny -> "Sunny"
        WeatherKind.Overcast -> "Overcast"
        WeatherKind.Rainy -> "Rainy"
        WeatherKind.Foggy -> "Foggy"
        WeatherKind.Clear -> "Clear"
    }
