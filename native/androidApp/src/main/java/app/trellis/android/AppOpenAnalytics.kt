package app.trellis.android

import android.app.Application
import android.content.Context
import app.trellis.ANDROID_SURFACE
import app.trellis.AppOpenCapture
import app.trellis.LiveServices
import app.trellis.PartialPublicEnv
import app.trellis.installationIdFrom
import app.trellis.mintInstallationId
import app.trellis.platformHttpCall
import app.trellis.recordAppOpen
import java.time.Instant
import kotlin.random.Random

private const val ANALYTICS_PREFS = "trellis.analytics"

private const val INSTALLATION_KEY = "installation"

/**
 * Records that the Android app opened. The event carries the shipped versionName and a random
 * installation id, and names no gardener.
 */
fun recordAndroidAppOpen(application: Application) {
    val version = BuildConfig.VERSION_NAME
    val installation = androidInstallationId(application) ?: return
    if (version.isEmpty()) return
    val env = androidAnalyticsEnv()
    Thread {
        recordAppOpen(
            LiveServices(env, platformHttpCall()),
            AppOpenCapture(
                version = version,
                surface = ANDROID_SURFACE,
                installation = installation,
                timestamp = Instant.now().toString(),
            ),
            UsageSwitch(application),
        )
    }.start()
}

internal fun androidInstallationId(application: Application): String? {
    val prefs = application.getSharedPreferences(ANALYTICS_PREFS, Context.MODE_PRIVATE)
    val stored = installationIdFrom(prefs.getString(INSTALLATION_KEY, null))
    if (stored != null) return stored
    val minted = mintInstallationId(System.currentTimeMillis()) { Random.nextDouble() }
    prefs.edit().putString(INSTALLATION_KEY, minted).apply()
    return minted
}

private fun androidAnalyticsEnv(): PartialPublicEnv =
    try {
        androidPublicEnv()
    } catch (_: IllegalArgumentException) {
        PartialPublicEnv()
    }
