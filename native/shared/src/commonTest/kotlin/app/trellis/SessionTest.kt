package app.trellis

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

class SessionTest {
    @Test
    fun aSupabaseSessionKeepsTheAccessAndRefreshTokens() {
        val session =
            gardenerSessionFrom(
                body =
                    """
                    {"access_token":"supabase-access","refresh_token":"supabase-refresh","expires_in":3600,"user":{"id":"11111111-1111-1111-1111-111111111111"}}
                    """.trimIndent(),
                nowEpochMs = 1_000,
                provider = SignInProvider.Email,
            )
        assertEquals("supabase-access", session!!.accessToken)
        assertEquals("supabase-refresh", session.refreshToken)
        assertFalse(isLocalSession(session))
        assertTrue(isSignedInSession(session))
        assertEquals("supabase-access", sessionAccessToken(session))
    }

    @Test
    fun aLocalTokenIsNotASignedInSession() {
        val session =
            GardenerSession(
                userId = LOCAL_USER_ID,
                accessToken = LOCAL_ACCESS_TOKEN,
                refreshToken = LOCAL_ACCESS_TOKEN,
                expiresAtEpochMs = 2_000,
                provider = SignInProvider.Email,
            )
        assertTrue(isLocalSession(session))
        assertFalse(isSignedInSession(session))
        assertEquals(null, sessionAccessToken(session))
        val store = MemorySessionStore()
        store.write(session)
        assertEquals(SessionState.SignedOut, sessionStateFrom(store))
    }

    @Test
    fun aGoogleAuthorizeAddressNamesTheGardenCallback() {
        val url = googleAuthorizeUrl("https://aaaaaaaaaaaaaaaaaaaa.supabase.co/", "challenge")
        assertTrue(url.startsWith("https://aaaaaaaaaaaaaaaaaaaa.supabase.co/auth/v1/authorize?"))
        assertTrue(url.contains("provider=google"))
        assertTrue(url.contains("code_challenge=challenge"))
        assertTrue(url.contains("code_challenge_method=S256"))
        assertEquals("returned-code", oauthCodeFrom("$GARDEN_OAUTH_REDIRECT?code=returned-code"))
    }
}
