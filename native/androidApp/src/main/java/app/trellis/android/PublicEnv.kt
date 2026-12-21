package app.trellis.android

import app.trellis.PartialPublicEnv
import app.trellis.readPartialPublicEnv

fun androidPublicEnv(): PartialPublicEnv =
    readPartialPublicEnv(
        mapOf(
            "EXPO_PUBLIC_SUPABASE_URL" to BuildConfig.EXPO_PUBLIC_SUPABASE_URL.emptyToNull(),
            "EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY" to
                BuildConfig.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY.emptyToNull(),
            "EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID" to BuildConfig.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID.emptyToNull(),
            "EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID" to
                BuildConfig.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID.emptyToNull(),
            "EXPO_PUBLIC_APPLE_SIGN_IN" to BuildConfig.EXPO_PUBLIC_APPLE_SIGN_IN.emptyToNull(),
            "EXPO_PUBLIC_POSTHOG_KEY" to BuildConfig.EXPO_PUBLIC_POSTHOG_KEY.emptyToNull(),
            "EXPO_PUBLIC_POSTHOG_HOST" to BuildConfig.EXPO_PUBLIC_POSTHOG_HOST.emptyToNull(),
            "EXPO_PUBLIC_ENGINE_URL" to BuildConfig.EXPO_PUBLIC_ENGINE_URL.emptyToNull(),
        ),
        "the Android build",
    )

private fun String.emptyToNull(): String? = if (isEmpty()) null else this
