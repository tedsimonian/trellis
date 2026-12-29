package app.trellis

const val APP_OPENED_EVENT = "app.opened"

const val ANDROID_SURFACE = "android"

const val IOS_SURFACE = "ios"

private const val HTTP_OK = 200

private const val ID_ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789"

private const val DRAWN_CHARACTERS = 24

private const val EARLIEST_EPOCH_MS = 0L

private val INSTALLATION_ID = Regex("^[0-9a-z]{1,12}-[0-9a-z]{24}$")

data class AppOpenCapture(
    val version: String,
    val surface: String,
    val installation: String,
    val timestamp: String,
)

/**
 * Mints an installation id from the instant it is minted and a run of drawn characters. The instant
 * is there because a phone makes no promise about how it seeded the draw.
 */
fun mintInstallationId(
    epochMs: Long,
    draw: () -> Double,
): String {
    val usable = if (epochMs < EARLIEST_EPOCH_MS) EARLIEST_EPOCH_MS else epochMs
    val minted = usable.toString(ID_ALPHABET.length)
    val drawn = CharArray(DRAWN_CHARACTERS) { drawCharacter(draw) }.concatToString()
    return "$minted-$drawn"
}

fun installationIdFrom(raw: String?): String? = raw?.takeIf { INSTALLATION_ID.matches(it) }

/**
 * Records that the app opened. The event names the shipped version and an installation id, and
 * builds no person profile. Sends nothing while the gardener shares no usage.
 *
 * @returns true when PostHog accepted the batch
 */
fun recordAppOpen(
    services: LiveServices,
    capture: AppOpenCapture,
    sharing: UsageSharing,
): Boolean {
    if (!appOpenCaptureHolds(capture)) return false
    val client = services.posthog(sharing) ?: return false
    val answer = client.capture(client.captureBody(appOpenEventJson(capture))) ?: return false
    return answer.status == HTTP_OK
}

internal fun appOpenEventJson(capture: AppOpenCapture): String =
    encodeJson(
        jsonObject(
            mapOf(
                "event" to jsonStringValue(APP_OPENED_EVENT),
                "timestamp" to jsonStringValue(capture.timestamp),
                "properties" to
                    jsonObject(
                        mapOf(
                            "distinct_id" to jsonStringValue(capture.installation),
                            "\$process_person_profile" to jsonBoolValue(false),
                            "\$geoip_disable" to jsonBoolValue(true),
                            "\$app_version" to jsonStringValue(capture.version),
                            "surface" to jsonStringValue(capture.surface),
                        ),
                    ),
            ),
        ),
    )

internal fun appOpenCaptureHolds(capture: AppOpenCapture): Boolean =
    capture.version.isNotEmpty() &&
        capture.timestamp.isNotEmpty() &&
        installationIdFrom(capture.installation) != null &&
        (capture.surface == ANDROID_SURFACE || capture.surface == IOS_SURFACE)

private fun drawCharacter(draw: () -> Double): Char {
    val at = (draw() * ID_ALPHABET.length).toInt().coerceIn(0, ID_ALPHABET.lastIndex)
    return ID_ALPHABET[at]
}
