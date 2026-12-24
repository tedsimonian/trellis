package app.trellis.android

import android.app.Application
import io.sentry.SentryEvent
import io.sentry.SentryOptions
import io.sentry.android.core.SentryAndroid

private const val ANDROID_SURFACE = "android"

/**
 * Starts crash reporting for the Android app. A missing DSN or version leaves reporting off, so an
 * event is never sent without the android surface and the shipped versionName.
 */
fun startAndroidCrashReports(application: Application) {
    val dsn = BuildConfig.SENTRY_DSN
    val release = BuildConfig.VERSION_NAME
    if (dsn.isEmpty() || release.isEmpty()) return
    SentryAndroid.init(application) { options ->
        options.dsn = dsn
        options.release = release
        options.setTag("surface", ANDROID_SURFACE)
        options.beforeSend =
            SentryOptions.BeforeSendCallback { event, _ ->
                taggedAndroidEvent(event, release)
            }
    }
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
