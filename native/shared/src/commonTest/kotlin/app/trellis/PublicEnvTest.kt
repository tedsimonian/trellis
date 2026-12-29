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
        assertNull(env.apiUrl)
        assertNull(env.sentryDsn)
        assertNull(env.clerkGardenPublishableKey)
    }

    @Test
    fun emptyPartialPublicEnvLeavesEveryValueAbsent() {
        val env = emptyPartialPublicEnv()
        assertNull(env.supabaseUrl)
        assertNull(env.engineUrl)
        assertNull(env.posthogKey)
        assertEquals(PartialPublicEnv(), env)
    }

    @Test
    fun aSecretSupabaseKeyIsRefused() {
        val failure =
            assertFailsWith<IllegalArgumentException> {
                readPartialPublicEnv(
                    mapOf("SUPABASE_PUBLISHABLE_KEY" to "sb_secret_not_for_the_app"),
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
                    mapOf("POSTHOG_KEY" to "phx_not_a_project_key"),
                    "a test",
                )
            }
        assertTrue(failure.message!!.contains("phc_"))
    }

    @Test
    fun aSentryDsnWithoutAPublicKeyIsRefused() {
        val failure =
            assertFailsWith<IllegalArgumentException> {
                readPartialPublicEnv(
                    mapOf("SENTRY_DSN" to "https://o0.ingest.sentry.io/0"),
                    "a test",
                )
            }
        assertTrue(failure.message!!.contains("SENTRY_DSN"))
    }

    @Test
    fun aPublicSentryDsnIsKept() {
        val env =
            readPartialPublicEnv(
                mapOf("SENTRY_DSN" to "https://examplePublicKey@o0.ingest.sentry.io/0"),
                "a test",
            )
        assertEquals("https://examplePublicKey@o0.ingest.sentry.io/0", env.sentryDsn)
    }

    @Test
    fun aClerkSecretKeyIsRefused() {
        val failure =
            assertFailsWith<IllegalArgumentException> {
                readPartialPublicEnv(
                    mapOf("CLERK_GARDEN_PUBLISHABLE_KEY" to "sk_test_not_for_the_app"),
                    "a test",
                )
            }
        assertTrue(failure.message!!.contains("pk_test_"))
    }

    @Test
    fun aClerkGardenPublishableKeyIsKept() {
        val env =
            readPartialPublicEnv(
                mapOf("CLERK_GARDEN_PUBLISHABLE_KEY" to "pk_test_00000000000000000000000000000000"),
                "a test",
            )
        assertEquals("pk_test_00000000000000000000000000000000", env.clerkGardenPublishableKey)
    }

    @Test
    fun publicEnvSourceDropsServerSecrets() {
        val kept =
            publicEnvSource(
                mapOf(
                    "ENGINE_URL" to "https://trellis-engine.example.vercel.app",
                    "EXPO_PUBLIC_ENGINE_URL" to "https://ignored.example.vercel.app",
                    "SUPABASE_SECRET_KEY" to "sb_secret_not_for_the_app",
                    "CLERK_GARDEN_SECRET_KEY" to "sk_test_not_for_the_app",
                    "CLERK_GARDEN_PUBLISHABLE_KEY" to "pk_test_00000000000000000000000000000000",
                ),
            )
        assertEquals("https://trellis-engine.example.vercel.app", kept["ENGINE_URL"])
        assertNull(kept["EXPO_PUBLIC_ENGINE_URL"])
        assertNull(kept["SUPABASE_SECRET_KEY"])
        assertNull(kept["CLERK_GARDEN_SECRET_KEY"])
        assertEquals("pk_test_00000000000000000000000000000000", kept["CLERK_GARDEN_PUBLISHABLE_KEY"])
    }

    @Test
    fun parseEnvFileSkipsCommentsAndKeepsPublicNames() {
        val parsed =
            parseEnvFile(
                """
                # comment
                ENGINE_URL=https://trellis-engine.example.vercel.app
                SUPABASE_SECRET_KEY=sb_secret_not_for_the_app
                """.trimIndent(),
            )
        assertEquals("https://trellis-engine.example.vercel.app", parsed["ENGINE_URL"])
        assertEquals("sb_secret_not_for_the_app", parsed["SUPABASE_SECRET_KEY"])
    }

    @Test
    fun expoPrefixedNamesAreNotRead() {
        val env =
            readPartialPublicEnv(
                mapOf(
                    "EXPO_PUBLIC_SUPABASE_URL" to "https://aaaaaaaaaaaaaaaaaaaa.supabase.co",
                    "EXPO_PUBLIC_ENGINE_URL" to "https://trellis-engine.example.vercel.app",
                    "EXPO_PUBLIC_POSTHOG_KEY" to "phc_0000000000000000000000",
                ),
                "a test",
            )
        assertNull(env.supabaseUrl)
        assertNull(env.engineUrl)
        assertNull(env.posthogKey)
    }
}
