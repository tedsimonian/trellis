package app.trellis.android

import app.trellis.PUBLIC_ENV_KEYS
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith
import kotlin.test.assertNull
import kotlin.test.assertTrue

class AndroidPublicEnvTest {
    @Test
    fun emptyBuildValuesStayAbsent() {
        val env = androidPublicEnvFrom(PUBLIC_ENV_KEYS.associateWith { "" })
        assertNull(env.supabaseUrl)
        assertNull(env.supabasePublishableKey)
        assertNull(env.engineUrl)
        assertNull(env.posthogKey)
        assertNull(env.clerkGardenPublishableKey)
    }

    @Test
    fun aSecretClerkKeyInTheAndroidBuildIsRefused() {
        val failure =
            assertFailsWith<IllegalArgumentException> {
                androidPublicEnvFrom(
                    mapOf("CLERK_GARDEN_PUBLISHABLE_KEY" to "sk_test_not_for_the_app"),
                )
            }
        assertTrue(failure.message!!.contains("pk_test_"))
    }

    @Test
    fun compiledPublicValuesAreRead() {
        val env =
            androidPublicEnvFrom(
                mapOf(
                    "SUPABASE_URL" to "https://aaaaaaaaaaaaaaaaaaaa.supabase.co",
                    "ENGINE_URL" to "https://trellis-engine.example.vercel.app",
                    "SUPABASE_PUBLISHABLE_KEY" to "",
                ),
            )
        assertEquals("https://aaaaaaaaaaaaaaaaaaaa.supabase.co", env.supabaseUrl)
        assertEquals("https://trellis-engine.example.vercel.app", env.engineUrl)
        assertNull(env.supabasePublishableKey)
    }

    @Test
    fun aSecretSupabaseKeyInTheAndroidBuildIsRefused() {
        val failure =
            assertFailsWith<IllegalArgumentException> {
                androidPublicEnvFrom(
                    mapOf("SUPABASE_PUBLISHABLE_KEY" to "sb_secret_not_for_the_app"),
                )
            }
        assertTrue(failure.message!!.contains("sb_publishable_"))
    }
}
