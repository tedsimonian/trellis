package app.trellis

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

class ClerkSessionTest {
    @Test
    fun aClerkSessionKeepsTheClerkToken() {
        val session =
            clerkGardenerSession(
                userId = "user_clerk",
                accessToken = "clerk-session-jwt",
                provider = SignInProvider.Email,
                nowEpochMs = 1_000,
            )
        assertEquals("clerk-session-jwt", session.accessToken)
        assertFalse(isLocalSession(session))
        assertTrue(isClerkSession(session))
        assertEquals("clerk-session-jwt", clerkAccessToken(session))
    }

    @Test
    fun aLocalTokenIsNotAClerkSession() {
        val session =
            GardenerSession(
                userId = LOCAL_USER_ID,
                accessToken = LOCAL_ACCESS_TOKEN,
                refreshToken = LOCAL_ACCESS_TOKEN,
                expiresAtEpochMs = 2_000,
                provider = SignInProvider.Email,
            )
        assertTrue(isLocalSession(session))
        assertFalse(isClerkSession(session))
        assertEquals(null, clerkAccessToken(session))
    }

    @Test
    fun aClerkUserWithALocalTokenIsStillLocal() {
        val session =
            GardenerSession(
                userId = "user_clerk",
                accessToken = LOCAL_ACCESS_TOKEN,
                refreshToken = LOCAL_ACCESS_TOKEN,
                expiresAtEpochMs = 2_000,
                provider = SignInProvider.Google,
            )
        assertTrue(isLocalSession(session))
        assertFalse(isClerkSession(session))
    }
}
