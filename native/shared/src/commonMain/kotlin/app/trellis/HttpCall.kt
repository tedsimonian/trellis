package app.trellis

data class HttpRequest(
    val method: String,
    val url: String,
    val headers: Map<String, String> = emptyMap(),
    val body: String? = null,
    val timeoutMs: Int,
)

data class HttpResponse(
    val status: Int,
    val body: String,
)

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
