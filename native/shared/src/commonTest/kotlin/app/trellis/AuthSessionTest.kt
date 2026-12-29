package app.trellis

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull

class AuthSessionTest {
    @Test
    fun aTokenAnswerBecomesASession() {
        val session =
            gardenerSessionFrom(
                body =
                    """
                    {
                      "access_token":"access",
                      "refresh_token":"refresh",
                      "expires_in":3600,
                      "user":{"id":"user-1"}
                    }
                    """.trimIndent(),
                nowEpochMs = 1_000,
                provider = SignInProvider.Apple,
            )
        assertEquals("user-1", session!!.userId)
        assertEquals("access", session.accessToken)
        assertEquals(3_601_000, session.expiresAtEpochMs)
        assertEquals(SignInProvider.Apple, session.provider)
    }

    @Test
    fun aFailedSignInIsNotASession() {
        assertNull(gardenerSessionFrom("{}", nowEpochMs = 1_000, provider = SignInProvider.Google))
    }

    @Test
    fun noReplyKeepsTheHeldSession() {
        assertEquals(EXPIRED, sessionAfterRefresh(EXPIRED, response = null, nowEpochMs = 5_000))
    }

    @Test
    fun aReplyThatIsNotARefusalKeepsTheHeldSession() {
        val replies =
            listOf(
                HttpResponse(status = 503, body = """{"code":"refresh_token_not_found"}"""),
                HttpResponse(status = 429, body = """{"code":429,"error_code":"over_request_rate_limit"}"""),
                HttpResponse(status = 401, body = """{"message":"Invalid API key"}"""),
                HttpResponse(status = 403, body = "<html>Sign in to this Wi-Fi</html>"),
                HttpResponse(status = 200, body = "<html>Sign in to this Wi-Fi</html>"),
            )
        for (reply in replies) {
            assertEquals(EXPIRED, sessionAfterRefresh(EXPIRED, reply, nowEpochMs = 5_000), reply.body)
        }
    }

    @Test
    fun aRefusedSessionSignsOut() {
        val bodies =
            listOf(
                """{"code":400,"error_code":"refresh_token_not_found","msg":"Invalid Refresh Token"}""",
                """{"code":"session_not_found","message":"Session from session_id claim does not exist"}""",
                """{"error":"invalid_grant","error_description":"Invalid Refresh Token"}""",
            )
        for (body in bodies) {
            assertNull(sessionAfterRefresh(EXPIRED, HttpResponse(status = 400, body = body), nowEpochMs = 5_000), body)
        }
    }

    @Test
    fun aFreshTokenReplacesTheHeldSession() {
        val body = """{"access_token":"new","refresh_token":"next","expires_in":3600,"user":{"id":"user-1"}}"""
        val settled = sessionAfterRefresh(EXPIRED, HttpResponse(status = 200, body = body), nowEpochMs = 5_000)
        assertEquals("new", settled?.accessToken)
        assertEquals("next", settled?.refreshToken)
        assertEquals(SignInProvider.Email, settled?.provider)
    }
}

private val EXPIRED =
    GardenerSession(
        userId = "user-1",
        accessToken = "old",
        refreshToken = "held",
        expiresAtEpochMs = 1_000,
        provider = SignInProvider.Email,
    )
