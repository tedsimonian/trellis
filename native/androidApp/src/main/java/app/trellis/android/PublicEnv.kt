package app.trellis.android

import app.trellis.PartialPublicEnv
import app.trellis.readPartialPublicEnv

fun androidPublicEnv(): PartialPublicEnv =
    androidPublicEnvFrom(
        mapOf(
            "SUPABASE_URL" to BuildConfig.SUPABASE_URL,
            "SUPABASE_PUBLISHABLE_KEY" to BuildConfig.SUPABASE_PUBLISHABLE_KEY,
            "GOOGLE_WEB_CLIENT_ID" to BuildConfig.GOOGLE_WEB_CLIENT_ID,
            "GOOGLE_ANDROID_CLIENT_ID" to BuildConfig.GOOGLE_ANDROID_CLIENT_ID,
            "APPLE_SIGN_IN" to BuildConfig.APPLE_SIGN_IN,
            "POSTHOG_KEY" to BuildConfig.POSTHOG_KEY,
            "POSTHOG_HOST" to BuildConfig.POSTHOG_HOST,
            "ENGINE_URL" to BuildConfig.ENGINE_URL,
            "API_URL" to BuildConfig.API_URL,
            "SENTRY_DSN" to BuildConfig.SENTRY_DSN,
            "CLERK_GARDEN_PUBLISHABLE_KEY" to BuildConfig.CLERK_GARDEN_PUBLISHABLE_KEY,
        ),
    )

/**
 * Reads the public values compiled into the Android build. An empty string is absent, because
 * BuildConfig stores a missing key as empty.
 */
internal fun androidPublicEnvFrom(values: Map<String, String>): PartialPublicEnv =
    readPartialPublicEnv(
        values.mapValues { (_, value) -> value.ifEmpty { null } },
        ANDROID_BUILD_ORIGIN,
    )

private const val ANDROID_BUILD_ORIGIN = "the Android build"
