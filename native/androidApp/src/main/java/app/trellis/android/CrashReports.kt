package app.trellis.android

import android.content.Context
import io.sentry.Sentry
import io.sentry.SentryEvent
import io.sentry.SentryOptions
import io.sentry.android.core.SentryAndroid
import io.sentry.transport.ITransportGate
import java.io.File

private const val ANDROID_SURFACE = "android"

private const val SENTRY_CACHE_FOLDER = "sentry"

/**
 * Starts crash reporting for the Android app. A missing DSN or version leaves reporting off, so an
 * event is never sent without the android surface and the shipped versionName. While the gardener
 * shares no usage, Sentry never starts and any waiting report is deleted.
 */
fun startAndroidCrashReports(context: Context) {
    val usageSwitch = UsageSwitch(context)
    if (!usageSwitch.isOn()) {
        deleteWaitingCrashReports(context)
        return
    }
    val dsn = BuildConfig.SENTRY_DSN
    val release = BuildConfig.VERSION_NAME
    if (dsn.isEmpty() || release.isEmpty()) return
    SentryAndroid.init(context) { options ->
        options.dsn = dsn
        options.release = release
        options.setTag("surface", ANDROID_SURFACE)
        options.setTransportGate(ITransportGate { usageSwitch.isOn() })
        options.beforeSend =
            SentryOptions.BeforeSendCallback { event, _ ->
                if (usageSwitch.sharesEventFrom(event.timestamp.time)) taggedAndroidEvent(event, release) else null
            }
    }
}

/**
 * Stops crash reporting and deletes every report still waiting on the phone. Turn the switch off
 * first: closing Sentry sends what is waiting unless the switch already blocks it.
 */
fun stopAndroidCrashReports(context: Context) {
    Sentry.close()
    deleteWaitingCrashReports(context)
}

private fun deleteWaitingCrashReports(context: Context) {
    File(context.cacheDir, SENTRY_CACHE_FOLDER).deleteRecursively()
}

/**
 * Forces every Android event onto the android surface and the shipped versionName.
 */
private fun taggedAndroidEvent(
    event: SentryEvent,
    release: String,
): SentryEvent {
    event.release = release
    event.setTag("surface", ANDROID_SURFACE)
    return event
}
