package app.trellis

const val APP_OPENED_EVENT = "app.opened"

const val ANDROID_SURFACE = "android"

const val IOS_SURFACE = "ios"

const val NEW_APP_OPEN_AFTER_AWAY_MS = 2_000L

const val APP_OPEN_NEVER_LEFT_MS = -1L

private const val HTTP_OK = 200

private const val MOST_PENDING_APP_OPENS = 20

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
 * Tells whether coming to the front is a new open. A background start never reaches this. A return
 * sooner than NEW_APP_OPEN_AFTER_AWAY_MS is the same open.
 *
 * @param leftForegroundAtMs when the app last left the front, or APP_OPEN_NEVER_LEFT_MS
 */
fun isNewAppOpen(
    leftForegroundAtMs: Long,
    nowMs: Long,
): Boolean {
    if (leftForegroundAtMs < 0L) return true
    return nowMs < leftForegroundAtMs || nowMs - leftForegroundAtMs >= NEW_APP_OPEN_AFTER_AWAY_MS
}

/**
 * Records that the app opened. The event names the shipped version and an installation id, and
 * builds no person profile.
 *
 * @returns true when PostHog accepted the batch
 */
fun recordAppOpen(
    services: LiveServices,
    capture: AppOpenCapture,
): Boolean {
    if (!appOpenCaptureHolds(capture)) return false
    val client = services.posthog() ?: return false
    val answer = client.capture(client.captureBody(appOpenEventJson(capture))) ?: return false
    return answer.status == HTTP_OK
}

/**
 * Sends each held open once. Answers the opens PostHog did not take, so the phone can try those
 * again later.
 */
fun sendPendingAppOpens(
    services: LiveServices,
    pending: List<AppOpenCapture>,
): List<AppOpenCapture> = pending.filter { capture -> !recordAppOpen(services, capture) }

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

fun pendingAppOpensJson(captures: List<AppOpenCapture>): String =
    encodeJson(
        JsonValue.Arr(
            captures.map { capture ->
                jsonObject(
                    mapOf(
                        "version" to jsonStringValue(capture.version),
                        "surface" to jsonStringValue(capture.surface),
                        "installation" to jsonStringValue(capture.installation),
                        "timestamp" to jsonStringValue(capture.timestamp),
                    ),
                )
            },
        ),
    )

fun pendingAppOpensFrom(raw: String?): List<AppOpenCapture> {
    val items = raw?.let { parseJson(it)?.asArray() } ?: return emptyList()
    return items.mapNotNull { item -> pendingAppOpenFrom(item) }
}

/**
 * Adds one unsent open. The same timestamp is kept once, and the oldest opens drop when the list
 * is full.
 */
fun rememberPendingAppOpen(
    pending: List<AppOpenCapture>,
    capture: AppOpenCapture,
): List<AppOpenCapture> {
    if (!appOpenCaptureHolds(capture)) return pending
    if (pending.any { held -> held.timestamp == capture.timestamp }) return pending
    return (pending + capture).takeLast(MOST_PENDING_APP_OPENS)
}

internal fun appOpenCaptureHolds(capture: AppOpenCapture): Boolean =
    capture.version.isNotEmpty() &&
        capture.timestamp.isNotEmpty() &&
        installationIdFrom(capture.installation) != null &&
        (capture.surface == ANDROID_SURFACE || capture.surface == IOS_SURFACE)

private fun pendingAppOpenFrom(item: JsonValue): AppOpenCapture? {
    val fields = item.asObject() ?: return null
    val capture =
        AppOpenCapture(
            version = fields.stringField("version") ?: return null,
            surface = fields.stringField("surface") ?: return null,
            installation = fields.stringField("installation") ?: return null,
            timestamp = fields.stringField("timestamp") ?: return null,
        )
    return capture.takeIf { appOpenCaptureHolds(it) }
}

private fun drawCharacter(draw: () -> Double): Char {
    val at = (draw() * ID_ALPHABET.length).toInt().coerceIn(0, ID_ALPHABET.lastIndex)
    return ID_ALPHABET[at]
}
