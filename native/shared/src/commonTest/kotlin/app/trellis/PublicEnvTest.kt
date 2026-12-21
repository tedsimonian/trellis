package app.trellis

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith
import kotlin.test.assertNull
import kotlin.test.assertTrue

class PublicEnvTest {
    @Test
    fun missingKeysStayAbsent() {
        val env = readPartialPublicEnv(emptyMap(), "a test")
        assertNull(env.supabaseUrl)
        assertNull(env.supabasePublishableKey)
        assertNull(env.engineUrl)
        assertNull(env.posthogKey)
    }

    @Test
    fun aSecretSupabaseKeyIsRefused() {
        val failure =
            assertFailsWith<IllegalArgumentException> {
                readPartialPublicEnv(
                    mapOf("EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY" to "sb_secret_not_for_the_app"),
                    "a test",
                )
            }
        assertTrue(failure.message!!.contains("sb_publishable_"))
    }

    @Test
    fun aPostHogPersonalKeyIsRefused() {
        val failure =
            assertFailsWith<IllegalArgumentException> {
                readPartialPublicEnv(
                    mapOf("EXPO_PUBLIC_POSTHOG_KEY" to "phx_not_a_project_key"),
                    "a test",
                )
            }
        assertTrue(failure.message!!.contains("phc_"))
    }

    @Test
    fun publicEnvSourceDropsServerSecrets() {
        val kept =
            publicEnvSource(
                mapOf(
                    "EXPO_PUBLIC_ENGINE_URL" to "https://trellis-engine.example.vercel.app",
                    "SUPABASE_SECRET_KEY" to "sb_secret_not_for_the_app",
                ),
            )
        assertEquals("https://trellis-engine.example.vercel.app", kept["EXPO_PUBLIC_ENGINE_URL"])
        assertNull(kept["SUPABASE_SECRET_KEY"])
    }

    @Test
    fun parseEnvFileSkipsCommentsAndKeepsPublicNames() {
        val parsed =
            parseEnvFile(
                """
                # comment
                EXPO_PUBLIC_ENGINE_URL=https://trellis-engine.example.vercel.app
                SUPABASE_SECRET_KEY=sb_secret_not_for_the_app
                """.trimIndent(),
            )
        assertEquals("https://trellis-engine.example.vercel.app", parsed["EXPO_PUBLIC_ENGINE_URL"])
        assertEquals("sb_secret_not_for_the_app", parsed["SUPABASE_SECRET_KEY"])
    }
}
