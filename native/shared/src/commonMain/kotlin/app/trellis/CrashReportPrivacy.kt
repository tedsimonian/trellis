package app.trellis

const val REMOVED_FROM_CRASH_REPORT = "[removed]"

private const val MASKED_PATH_SEGMENT = "*"

val CRASH_REPORT_BREADCRUMB_KEYS =
    setOf(
        "action",
        "charging",
        "connectivity",
        "duration_ms",
        "level",
        "method",
        "network_type",
        "plugged",
        "position",
        "request_body_size",
        "request_start",
        "response_body_size",
        "screen",
        "state",
        "status_code",
        "url",
        "view.class",
        "view.id",
    )

val CRASH_REPORT_CONTEXTS = setOf("app", "device", "gpu", "os", "runtime", "trace")

private val WEB_ADDRESS = Regex("^(https?)://(?:[^/?#]*@)?([A-Za-z0-9.-]+(?::[0-9]+)?)([^?#]*)")

private val FIXED_PATH_SEGMENT = Regex("v[0-9]{1,2}|[a-z][a-z_-]*")

private val FIXED_ERROR_TEXT =
    Regex(
        "HTTP Client Error with status code: [0-9]{3}|" +
            "App hanging for at least [0-9]+ ms|" +
            "ANR for at least [0-9]+ ms|" +
            "Index out of range|" +
            "Unexpectedly found nil while (?:implicitly )?unwrapping an Optional value|" +
            "on a null object reference",
    )

/**
 * Names where a crash report came from, so a developer's own build is never counted as a
 * gardener's.
 */
fun crashReportEnvironment(isDebugBuild: Boolean): String = if (isDebugBuild) "development" else "production"

/**
 * Keeps the scheme, host and fixed path words of a web address. The query, fragment and sign-in
 * part are dropped, and a path segment that could be an ID, a token or an email address is masked.
 * A lowercase word in a path is kept, so an endpoint must never put a gardener's value there.
 */
fun crashReportUrl(address: String): String {
    val (scheme, host, path) = WEB_ADDRESS.find(address)?.destructured ?: return REMOVED_FROM_CRASH_REPORT
    return "$scheme://$host" + path.split('/').joinToString("/", transform = ::crashReportPathSegment)
}

private fun crashReportPathSegment(segment: String): String =
    if (segment.isEmpty() || FIXED_PATH_SEGMENT.matches(segment)) segment else MASKED_PATH_SEGMENT

/**
 * Keeps only the wording that a platform or the crash reporter always writes the same way. Any
 * other error text can quote a gardener's value or the phone's memory, so none of it is kept.
 */
fun crashReportErrorText(text: String): String = FIXED_ERROR_TEXT.find(text)?.value ?: REMOVED_FROM_CRASH_REPORT
