package app.trellis

import java.net.HttpURLConnection
import java.net.URI

actual fun platformHttpCall(): HttpCall = HttpCall { request -> sendWithUrlConnection(request) }

internal fun sendWithUrlConnection(request: HttpRequest): HttpResponse? =
    try {
        val connection = URI(request.url).toURL().openConnection() as HttpURLConnection
        connection.requestMethod = request.method
        connection.connectTimeout = request.timeoutMs
        connection.readTimeout = request.timeoutMs
        connection.instanceFollowRedirects = true
        for ((name, value) in request.headers) {
            connection.setRequestProperty(name, value)
        }
        val body = bodyBytes(request)
        if (body != null) {
            connection.doOutput = true
            connection.outputStream.use { stream -> stream.write(body) }
        }
        val status = connection.responseCode
        val stream = if (status >= 400) connection.errorStream else connection.inputStream
        val answer = stream?.use { it.readBytes() } ?: ByteArray(0)
        connection.disconnect()
        HttpResponse(status = status, bytes = answer)
    } catch (_: Exception) {
        null
    }
