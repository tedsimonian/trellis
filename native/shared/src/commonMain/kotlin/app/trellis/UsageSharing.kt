package app.trellis

const val USAGE_HEADER = "X-Trellis-Usage"

const val USAGE_OFF = "off"

fun interface UsageSharing {
    /**
     * Reads the gardener's one choice about usage counts and crash reports as it stands now. Ask
     * again before every send, because the gardener can turn sharing off while an event is waiting.
     */
    fun isOn(): Boolean
}

/**
 * Tells the product API when the gardener shares no usage, because that API counts some requests
 * itself. The choice is read as each request leaves, so an answer that waited offline carries the
 * choice at that moment.
 *
 * @param apiUrl the product API, or null when this build has none. Other hosts never see the header.
 */
internal fun httpTellingUsage(
    http: HttpCall,
    apiUrl: String?,
    sharing: UsageSharing,
): HttpCall {
    val apiRoot = apiUrl?.let { joinUrl(it, "/") } ?: return http
    return HttpCall { request ->
        val mustTell = request.url.startsWith(apiRoot) && !sharing.isOn()
        http.send(if (mustTell) request.copy(headers = request.headers + (USAGE_HEADER to USAGE_OFF)) else request)
    }
}
