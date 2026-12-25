package app.trellis

/**
 * Builds one PostHog capture event. The app version is stored with the event so a crash or a
 * measurement can be read against the build that sent it.
 */
fun productEventJson(
    event: String,
    distinctId: String,
    appVersion: String,
    extra: Map<String, String> = emptyMap(),
): String {
    val properties =
        linkedMapOf<String, JsonValue>(
            "\$app_version" to jsonStringValue(appVersion),
            "surface" to jsonStringValue(extra["surface"] ?: "app"),
        )
    for ((key, value) in extra) {
        if (key == "surface") continue
        properties[key] = jsonStringValue(value)
    }
    return encodeJson(
        jsonObject(
            mapOf(
                "event" to jsonStringValue(event),
                "distinct_id" to jsonStringValue(distinctId),
                "properties" to jsonObject(properties),
            ),
        ),
    )
}
