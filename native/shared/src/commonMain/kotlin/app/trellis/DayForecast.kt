package app.trellis

const val WEATHER_SUNNY = "sunny"

const val WEATHER_OVERCAST = "overcast"

const val WEATHER_FOGGY = "foggy"

const val WEATHER_RAINY = "rainy"

const val WEATHER_SNOWY = "snowy"

class DayForecast(
    private val http: HttpCall,
) {
    /**
     * Reads today's weather word and temperature for a place. The journal page shows these; they
     * are not a stored climate cell.
     */
    fun today(
        place: GardenPlace,
        day: String,
    ): DayWeather? {
        val url =
            "$FORECAST_HOST/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}" +
                "&timezone=${encodeQueryValue(place.timezone)}" +
                "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum" +
                "&forecast_days=1"
        val response = http.send(HttpRequest("GET", url, timeoutMs = LOOKUP_TIMEOUT_MS)) ?: return null
        if (response.status !in 200..299) return null
        return dayWeatherFrom(response.body, day)
    }
}

internal fun dayWeatherFrom(
    body: String,
    day: String,
): DayWeather? {
    val daily = parseJson(body)?.asObject()?.objectField("daily") ?: return null
    val dates = daily.arrayField("time") ?: return null
    val index = dates.indexOfFirst { it.asString() == day }.takeIf { it >= 0 } ?: 0
    val code =
        daily
            .arrayField("weather_code")
            ?.getOrNull(index)
            ?.asNumber()
            ?.toInt()
    val high = daily.arrayField("temperature_2m_max")?.getOrNull(index)?.asNumber()
    val low = daily.arrayField("temperature_2m_min")?.getOrNull(index)?.asNumber()
    val temperature = high ?: low ?: return null
    val word = weatherWordFrom(code, daily.arrayField("precipitation_sum")?.getOrNull(index)?.asNumber())
    return DayWeather(word, temperature)
}

/**
 * Names the weather in a full word from an Open-Meteo weather code. Rain wins over a dry code when
 * the day's precipitation is above zero.
 *
 * @param precipitationMm millimetres of rain that day, or null when the forecast left it out
 */
fun weatherWordFrom(
    weatherCode: Int?,
    precipitationMm: Double?,
): String {
    if (precipitationMm != null && precipitationMm > 0.0) return WEATHER_RAINY
    val code = weatherCode ?: return WEATHER_OVERCAST
    return when (code) {
        in FOG_CODES -> WEATHER_FOGGY
        in RAIN_CODES -> WEATHER_RAINY
        in SNOW_CODES -> WEATHER_SNOWY
        in OVERCAST_CODES -> WEATHER_OVERCAST
        else -> WEATHER_SUNNY
    }
}

private val FOG_CODES = 45..48

private val RAIN_CODES = 51..67

private val SNOW_CODES = 71..77

private val OVERCAST_CODES = 2..3
