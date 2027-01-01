package app.trellis.android

import android.app.Activity
import android.app.Application
import android.content.Context
import android.os.Bundle
import app.trellis.ANDROID_SURFACE
import app.trellis.APP_OPEN_NEVER_LEFT_MS
import app.trellis.AppOpenCapture
import app.trellis.LiveServices
import app.trellis.PartialPublicEnv
import app.trellis.installationIdFrom
import app.trellis.isNewAppOpen
import app.trellis.mintInstallationId
import app.trellis.pendingAppOpensFrom
import app.trellis.pendingAppOpensJson
import app.trellis.platformHttpCall
import app.trellis.recordAppOpen
import app.trellis.rememberPendingAppOpen
import app.trellis.sendPendingAppOpens
import java.time.Instant
import java.util.concurrent.Executors
import kotlin.random.Random

private const val ANALYTICS_PREFS = "trellis.analytics"

private const val INSTALLATION_KEY = "installation"

private const val PENDING_KEY = "pending-opens"

/**
 * Watches for the Android app coming to the front. A background start, such as a task notice, does
 * not count as an open.
 */
fun watchAndroidAppOpens(application: Application) {
    application.registerActivityLifecycleCallbacks(AndroidAppOpenWatch(application))
}

internal fun recordAndroidAppOpen(application: Application) {
    val version = BuildConfig.VERSION_NAME
    val installation = androidInstallationId(application) ?: return
    if (version.isEmpty()) return
    val capture =
        AppOpenCapture(
            version = version,
            surface = ANDROID_SURFACE,
            installation = installation,
            timestamp = Instant.now().toString(),
        )
    AndroidAppOpenSender.send(application, capture, newOpen = true)
}

internal fun flushAndroidAppOpens(application: Application) {
    AndroidAppOpenSender.send(application, capture = null, newOpen = false)
}

internal fun androidInstallationId(application: Application): String? {
    val prefs = application.getSharedPreferences(ANALYTICS_PREFS, Context.MODE_PRIVATE)
    val stored = installationIdFrom(prefs.getString(INSTALLATION_KEY, null))
    if (stored != null) return stored
    val minted = mintInstallationId(System.currentTimeMillis()) { Random.nextDouble() }
    prefs.edit().putString(INSTALLATION_KEY, minted).apply()
    return minted
}

private object AndroidAppOpenSender {
    private val executor = Executors.newSingleThreadExecutor()

    fun send(
        application: Application,
        capture: AppOpenCapture?,
        newOpen: Boolean,
    ) {
        executor.execute {
            sendNow(application, capture, newOpen)
        }
    }

    private fun sendNow(
        application: Application,
        capture: AppOpenCapture?,
        newOpen: Boolean,
    ) {
        val env = androidAnalyticsEnv()
        val services = LiveServices(env, platformHttpCall(), BuildConfig.VERSION_NAME)
        var pending = sendPendingAppOpens(services, readPending(application))
        if (newOpen && capture != null && services.posthog() != null) {
            if (!recordAppOpen(services, capture)) {
                pending = rememberPendingAppOpen(pending, capture)
            }
        }
        writePending(application, pending)
    }
}

private class AndroidAppOpenWatch(
    private val application: Application,
) : Application.ActivityLifecycleCallbacks {
    private var startedActivities = 0
    private var inForeground = false
    private var leftForegroundAtMs: Long = APP_OPEN_NEVER_LEFT_MS

    override fun onActivityStarted(activity: Activity) {
        startedActivities += 1
        if (startedActivities != 1) return
        if (inForeground) return
        val nowMs = System.currentTimeMillis()
        if (isNewAppOpen(leftForegroundAtMs, nowMs)) {
            recordAndroidAppOpen(application)
        } else {
            flushAndroidAppOpens(application)
        }
        inForeground = true
    }

    override fun onActivityStopped(activity: Activity) {
        startedActivities = (startedActivities - 1).coerceAtLeast(0)
        if (startedActivities != 0) return
        inForeground = false
        leftForegroundAtMs = System.currentTimeMillis()
    }

    override fun onActivityCreated(
        activity: Activity,
        savedInstanceState: Bundle?,
    ) = Unit

    override fun onActivityResumed(activity: Activity) = Unit

    override fun onActivityPaused(activity: Activity) = Unit

    override fun onActivitySaveInstanceState(
        activity: Activity,
        outState: Bundle,
    ) = Unit

    override fun onActivityDestroyed(activity: Activity) = Unit
}

private fun readPending(application: Application): List<AppOpenCapture> {
    val prefs = application.getSharedPreferences(ANALYTICS_PREFS, Context.MODE_PRIVATE)
    return pendingAppOpensFrom(prefs.getString(PENDING_KEY, null))
}

private fun writePending(
    application: Application,
    pending: List<AppOpenCapture>,
) {
    val prefs = application.getSharedPreferences(ANALYTICS_PREFS, Context.MODE_PRIVATE)
    prefs.edit().putString(PENDING_KEY, pendingAppOpensJson(pending)).apply()
}

private fun androidAnalyticsEnv(): PartialPublicEnv =
    try {
        androidPublicEnv()
    } catch (_: IllegalArgumentException) {
        PartialPublicEnv()
    }
