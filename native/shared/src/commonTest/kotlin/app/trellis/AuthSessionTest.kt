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
}
