package app.trellis

import kotlinx.cinterop.ExperimentalForeignApi
import platform.Foundation.NSData
import platform.Foundation.NSHTTPURLResponse
import platform.Foundation.NSMutableURLRequest
import platform.Foundation.NSString
import platform.Foundation.NSURL
import platform.Foundation.NSURLSession
import platform.Foundation.NSUTF8StringEncoding
import platform.Foundation.create
import platform.Foundation.dataTaskWithRequest
import platform.Foundation.dataUsingEncoding
import platform.Foundation.setHTTPBody
import platform.Foundation.setHTTPMethod
import platform.Foundation.setValue
import platform.darwin.dispatch_semaphore_create
import platform.darwin.dispatch_semaphore_signal
import platform.darwin.dispatch_semaphore_wait
import platform.darwin.DISPATCH_TIME_FOREVER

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
    val body = request.body
    if (body != null) {
        urlRequest.setHTTPBody((body as NSString).dataUsingEncoding(NSUTF8StringEncoding))
    }
    var status: Int? = null
    var text = ""
    val done = dispatch_semaphore_create(0)
    val task =
        NSURLSession.sharedSession.dataTaskWithRequest(urlRequest) { data, response, _ ->
            val http = response as? NSHTTPURLResponse
            status = http?.statusCode?.toInt()
            text = data?.utf8Text() ?: ""
            dispatch_semaphore_signal(done)
        }
    task.resume()
    dispatch_semaphore_wait(done, DISPATCH_TIME_FOREVER)
    val code = status ?: return null
    return HttpResponse(status = code, body = text)
}

@OptIn(ExperimentalForeignApi::class)
private fun NSData.utf8Text(): String = NSString.create(this, NSUTF8StringEncoding) as String

private const val MILLIS_PER_SECOND = 1000.0
