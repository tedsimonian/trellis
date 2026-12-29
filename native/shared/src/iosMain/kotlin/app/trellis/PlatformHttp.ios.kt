package app.trellis

import kotlinx.cinterop.ExperimentalForeignApi
import platform.Foundation.NSHTTPURLResponse
import platform.Foundation.NSMutableURLRequest
import platform.Foundation.NSURL
import platform.Foundation.NSURLSession
import platform.Foundation.dataTaskWithRequest
import platform.Foundation.setHTTPBody
import platform.Foundation.setHTTPMethod
import platform.Foundation.setValue
import platform.darwin.DISPATCH_TIME_FOREVER
import platform.darwin.dispatch_semaphore_create
import platform.darwin.dispatch_semaphore_signal
import platform.darwin.dispatch_semaphore_wait

@OptIn(ExperimentalForeignApi::class)
actual fun platformHttpCall(): HttpCall = HttpCall { request -> sendWithUrlSession(request) }

@OptIn(ExperimentalForeignApi::class)
private fun sendWithUrlSession(request: HttpRequest): HttpResponse? {
    val url = NSURL.URLWithString(request.url) ?: return null
    val urlRequest = NSMutableURLRequest.requestWithURL(url)
    urlRequest.setHTTPMethod(request.method)
    urlRequest.setTimeoutInterval(request.timeoutMs / MILLIS_PER_SECOND)
    for ((name, value) in request.headers) {
        urlRequest.setValue(value, forHTTPHeaderField = name)
    }
    bodyBytes(request)?.let { urlRequest.setHTTPBody(foundationData(it)) }
    var status: Int? = null
    var answer = ByteArray(0)
    val done = dispatch_semaphore_create(0)
    val task =
        NSURLSession.sharedSession.dataTaskWithRequest(urlRequest) { data, response, _ ->
            val http = response as? NSHTTPURLResponse
            status = http?.statusCode?.toInt()
            data?.let { answer = kotlinBytes(it) }
            dispatch_semaphore_signal(done)
        }
    task.resume()
    dispatch_semaphore_wait(done, DISPATCH_TIME_FOREVER)
    val code = status ?: return null
    return HttpResponse(status = code, bytes = answer)
}

private const val MILLIS_PER_SECOND = 1000.0
