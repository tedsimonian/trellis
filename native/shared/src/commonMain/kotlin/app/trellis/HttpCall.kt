package app.trellis

/**
 * One request. [bytes] goes as it is and stands in for [body].
 */
data class HttpRequest(
    val method: String,
    val url: String,
    val headers: Map<String, String> = emptyMap(),
    val body: String? = null,
    val bytes: ByteArray? = null,
    val timeoutMs: Int,
)

fun bodyBytes(request: HttpRequest): ByteArray? = request.bytes ?: request.body?.encodeToByteArray()

class HttpResponse(
    val status: Int,
    val bytes: ByteArray,
) {
    constructor(status: Int, body: String) : this(status, body.encodeToByteArray())

    val body: String by lazy { bytes.decodeToString() }
}

fun interface HttpCall {
    /**
     * Sends one request. Answers null when the host cannot be reached, including a timeout.
     */
    fun send(request: HttpRequest): HttpResponse?
}

expect fun platformHttpCall(): HttpCall

/**
 * The HTTP client this platform uses. Swift calls this concrete function because an expect
 * declaration is not part of the iOS framework interface.
 */
fun sharedHttpCall(): HttpCall = platformHttpCall()
