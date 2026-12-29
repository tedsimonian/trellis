package app.trellis

import kotlin.test.Test
import kotlin.test.assertEquals

class CrashReportPrivacyTest {
    @Test
    fun aWebAddressKeepsItsHostAndFixedPathOnly() {
        val kept =
            mapOf(
                "https://api.open-meteo.com/v1/forecast?latitude=12.345&longitude=-67.891" to
                    "https://api.open-meteo.com/v1/forecast",
                "https://geocoding-api.open-meteo.com/v1/search#Testville" to
                    "https://geocoding-api.open-meteo.com/v1/search",
                "https://someone:secret@example.com:8443/rest/v1/rpc/create_garden" to
                    "https://example.com:8443/rest/v1/rpc/create_garden",
                "https://example.com/v1/client/sessions/sess_2abC/tokens" to
                    "https://example.com/v1/client/sessions/*/tokens",
                "https://example.com/people/someone@example.com/12.345,-67.891/" to
                    "https://example.com/people/*/*/",
            )
        for ((address, expected) in kept) {
            assertEquals(expected, crashReportUrl(address))
            assertEquals(expected, crashReportUrl(expected))
        }
    }

    @Test
    fun anAddressThatIsNotAWebAddressIsRemoved() {
        assertEquals(REMOVED_FROM_CRASH_REPORT, crashReportUrl("geo:12.345,-67.891"))
        assertEquals(REMOVED_FROM_CRASH_REPORT, crashReportUrl("Testville"))
    }

    @Test
    fun errorTextKeepsOnlyFixedWording() {
        assertEquals(
            "HTTP Client Error with status code: 500",
            crashReportErrorText("HTTP Client Error with status code: 500"),
        )
        assertEquals("Index out of range", crashReportErrorText("Testville > Fatal error: Index out of range"))
        assertEquals(REMOVED_FROM_CRASH_REPORT, crashReportErrorText("latitude == 12.345"))
    }

    @Test
    fun onlyAReleaseBuildReportsAsProduction() {
        assertEquals("production", crashReportEnvironment(isDebugBuild = false))
        assertEquals("development", crashReportEnvironment(isDebugBuild = true))
    }
}
