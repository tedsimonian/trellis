package app.trellis.android

import app.trellis.PartialPublicEnv
import app.trellis.readPartialPublicEnv

fun androidPublicEnv(): PartialPublicEnv =
    readPartialPublicEnv(
        mapOf(
            "SUPABASE_URL" to BuildConfig.SUPABASE_URL.emptyToNull(),
            "SUPABASE_PUBLISHABLE_KEY" to BuildConfig.SUPABASE_PUBLISHABLE_KEY.emptyToNull(),
            "GOOGLE_WEB_CLIENT_ID" to BuildConfig.GOOGLE_WEB_CLIENT_ID.emptyToNull(),
            "GOOGLE_ANDROID_CLIENT_ID" to BuildConfig.GOOGLE_ANDROID_CLIENT_ID.emptyToNull(),
            "APPLE_SIGN_IN" to BuildConfig.APPLE_SIGN_IN.emptyToNull(),
            "POSTHOG_KEY" to BuildConfig.POSTHOG_KEY.emptyToNull(),
            "POSTHOG_HOST" to BuildConfig.POSTHOG_HOST.emptyToNull(),
            "ENGINE_URL" to BuildConfig.ENGINE_URL.emptyToNull(),
            "API_URL" to BuildConfig.API_URL.emptyToNull(),
        ),
        "the Android build",
    )

private fun String.emptyToNull(): String? = if (isEmpty()) null else this
