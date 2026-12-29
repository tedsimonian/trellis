package app.trellis.android

import io.sentry.Breadcrumb
import io.sentry.Hint
import io.sentry.ITransportFactory
import io.sentry.Sentry
import io.sentry.SentryEnvelope
import io.sentry.SentryEvent
import io.sentry.SentryOptions
import io.sentry.TransactionOptions
import io.sentry.protocol.Request
import io.sentry.protocol.User
import io.sentry.transport.ITransport
import io.sentry.transport.RateLimiter
import java.io.ByteArrayOutputStream
import java.util.concurrent.CopyOnWriteArrayList
import kotlin.test.AfterTest
import kotlin.test.BeforeTest
import kotlin.test.Test
import kotlin.test.assertContains
import kotlin.test.assertFalse

private const val FORECAST_URL = "https://api.open-meteo.com/v1/forecast"
private const val FORECAST_QUERY = "latitude=12.345&longitude=-67.891"
private const val SEARCH_URL = "https://geocoding-api.open-meteo.com/v1/search"
private const val SEARCH_QUERY = "name=Testville&count=5"
private const val SERVER_ERROR = 500
private val GARDENER_VALUES = listOf("12.345", "67.891", "Testville", "someone@example.com", "secret-token")

class CrashReportsTest {
    private val network = CaughtNetwork()

    /**
     * Runs the real crash reporter with the app's settings and reads what it hands to the network.
     * The network is replaced, so nothing is sent.
     */
    @BeforeTest
    fun startCrashReports() {
        Sentry.init { options ->
            options.dsn = "https://public@crash-reports.invalid/1"
            options.tracesSampleRate = 1.0
            options.setTransportFactory(ITransportFactory { sentryOptions, _ -> network.also { it.options = sentryOptions } })
            configureAndroidCrashReports(options, "0.0.0-test")
        }
    }

    @AfterTest
    fun stopCrashReports() = Sentry.close()

    @Test
    fun placeLookupsLeaveNoPlaceInALaterReport() {
        Sentry.addBreadcrumb(Breadcrumb.http("$SEARCH_URL?$SEARCH_QUERY", "GET", SERVER_ERROR))
        Sentry.addBreadcrumb(Breadcrumb.http("$FORECAST_URL?$FORECAST_QUERY", "GET", SERVER_ERROR))
        Sentry.captureException(IllegalArgumentException("latitude == 12.345 for Testville"))

        assertContains(network.sent(), SEARCH_URL)
        assertContains(network.sent(), FORECAST_URL)
        assertContains(network.sent(), "IllegalArgumentException")
        assertNoGardenerValues()
    }

    @Test
    fun aFailedRequestIsReportedWithoutItsQuery() {
        val failed =
            Request().apply {
                url = "$SEARCH_URL?$SEARCH_QUERY"
                queryString = SEARCH_QUERY
                method = "GET"
                headers = mapOf("X-Session" to "secret-token")
            }
        Sentry.captureEvent(SentryEvent(Exception("$FORECAST_URL?$FORECAST_QUERY failed")).apply { request = failed })

        assertContains(network.sent(), "\"url\":\"$SEARCH_URL\"")
        assertNoGardenerValues()
    }

    @Test
    fun wordsFromTheScreenAndTheAccountAreRemoved() {
        Sentry.addBreadcrumb(Breadcrumb.userInteraction("ui.click", "email", "Field", "Testville", emptyMap()))
        Sentry.captureMessage("Sign in failed for someone@example.com with secret-token") { scope ->
            scope.user =
                User().apply {
                    id = "phone"
                    email = "someone@example.com"
                }
            scope.setExtra("search", "Testville")
            scope.setContexts("garden", "Testville")
        }

        assertContains(network.sent(), "\"id\":\"phone\"")
        assertContains(network.sent(), "\"environment\":\"development\"")
        assertNoGardenerValues()
    }

    @Test
    fun aPerformanceTraceIsNeverSent() {
        val trace = Sentry.startTransaction("weather", "test", TransactionOptions().apply { isBindToScope = true })
        trace.startChild("http.client", "GET $FORECAST_URL?$FORECAST_QUERY").finish()
        trace.finish()

        assertFalse(network.sent().contains("\"type\":\"transaction\""))
        assertNoGardenerValues()
    }

    private fun assertNoGardenerValues() {
        for (value in GARDENER_VALUES) assertFalse(network.sent().contains(value), "$value is in the report")
    }
}

private class CaughtNetwork : ITransport {
    lateinit var options: SentryOptions
    private val envelopes = CopyOnWriteArrayList<String>()

    fun sent(): String = envelopes.joinToString("\n")

    override fun send(
        envelope: SentryEnvelope,
        hint: Hint,
    ) {
        val bytes = ByteArrayOutputStream()
        options.serializer.serialize(envelope, bytes)
        envelopes += bytes.toString(Charsets.UTF_8.name())
    }

    override fun flush(timeoutMillis: Long) = Unit

    override fun getRateLimiter(): RateLimiter? = null

    override fun close(isRestarting: Boolean) = Unit

    override fun close() = Unit
}
