package app.trellis

import java.net.HttpURLConnection
import java.net.URI

actual fun platformHttpCall(): HttpCall = HttpCall { request -> sendWithUrlConnection(request) }

internal fun sendWithUrlConnection(request: HttpRequest): HttpResponse? {
    return try {
        val connection = URI(request.url).toURL().openConnection() as HttpURLConnection
        connection.requestMethod = request.method
        connection.connectTimeout = request.timeoutMs
        connection.readTimeout = request.timeoutMs
        connection.instanceFollowRedirects = true
        for ((name, value) in request.headers) {
            connection.setRequestProperty(name, value)
        }
        val body = request.body
        if (body != null) {
            connection.doOutput = true
            connection.outputStream.use { stream -> stream.write(body.encodeToByteArray()) }
        }
        val status = connection.responseCode
        val stream = if (status >= 400) connection.errorStream else connection.inputStream
        val text = stream?.bufferedReader()?.readText() ?: ""
        connection.disconnect()
        HttpResponse(status = status, body = text)
    } catch (_: Exception) {
        null
    }
}
