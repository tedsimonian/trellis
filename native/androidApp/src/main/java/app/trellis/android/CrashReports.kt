package app.trellis.android

import android.content.Context
import app.trellis.CRASH_REPORT_BREADCRUMB_KEYS
import app.trellis.CRASH_REPORT_CONTEXTS
import app.trellis.crashReportEnvironment
import app.trellis.crashReportErrorText
import app.trellis.crashReportUrl
import io.sentry.Breadcrumb
import io.sentry.Sentry
import io.sentry.SentryEvent
import io.sentry.SentryOptions
import io.sentry.android.core.SentryAndroid
import io.sentry.protocol.Message
import io.sentry.protocol.Request
import io.sentry.protocol.User
import io.sentry.transport.ITransportGate
import java.io.File

private const val ANDROID_SURFACE = "android"
private const val ADDRESS_KEY = "url"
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
        configureAndroidCrashReports(options, release)
        obeyUsageSwitch(options, usageSwitch)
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
 * Blocks everything Sentry sends while the switch is off. Session records skip beforeSend, so the
 * block sits on the network. Call this after beforeSend is set, because it wraps it.
 */
private fun obeyUsageSwitch(
    options: SentryOptions,
    usageSwitch: UsageSwitch,
) {
    options.setTransportGate(ITransportGate { usageSwitch.isOn() })
    val cleanEvent = options.beforeSend
    options.beforeSend =
        SentryOptions.BeforeSendCallback { event, hint ->
            if (usageSwitch.sharesEventFrom(event.timestamp.time)) cleanEvent?.execute(event, hint) else null
        }
}

/**
 * Puts the android surface and the shipped versionName on every event, and keeps a gardener's
 * place, search, email and tokens out of it. Performance traces carry web addresses too, so none is
 * sent.
 */
internal fun configureAndroidCrashReports(
    options: SentryOptions,
    release: String,
) {
    options.release = release
    options.environment = crashReportEnvironment(isDebugBuild = BuildConfig.DEBUG)
    options.setTag("surface", ANDROID_SURFACE)
    options.beforeBreadcrumb = SentryOptions.BeforeBreadcrumbCallback { breadcrumb, _ -> privateBreadcrumb(breadcrumb) }
    options.beforeSendTransaction = SentryOptions.BeforeSendTransactionCallback { _, _ -> null }
    options.beforeSend =
        SentryOptions.BeforeSendCallback { event, _ ->
            removeGardenerValues(event)
            taggedAndroidEvent(event, release)
        }
}

private fun removeGardenerValues(event: SentryEvent) {
    event.message =
        event.message?.let { message ->
            Message().apply { formatted = crashReportErrorText(message.formatted ?: message.message.orEmpty()) }
        }
    event.exceptions?.forEach { exception ->
        exception.value = exception.value?.let(::crashReportErrorText)
        exception.mechanism?.description = null
        exception.mechanism?.data = null
    }
    event.breadcrumbs = event.breadcrumbs?.map(::privateBreadcrumb)
    event.request = event.request?.let(::privateRequest)
    event.contexts
        .keys()
        .toList()
        .filterNot(CRASH_REPORT_CONTEXTS::contains)
        .forEach(event.contexts::remove)
    event.contexts.device?.timezone = null
    event.user = event.user?.let { user -> User().apply { id = user.id } }
    event.setExtras(null)
}

/**
 * Keeps the kind of step and its safe details. The message and the other details can hold words
 * from the screen.
 */
private fun privateBreadcrumb(breadcrumb: Breadcrumb): Breadcrumb {
    breadcrumb.message = null
    breadcrumb.data.keys
        .filterNot(CRASH_REPORT_BREADCRUMB_KEYS::contains)
        .forEach(breadcrumb::removeData)
    breadcrumb.getData(ADDRESS_KEY)?.let { address ->
        breadcrumb.setData(ADDRESS_KEY, crashReportUrl(address.toString()))
    }
    return breadcrumb
}

private fun privateRequest(request: Request): Request =
    Request().apply {
        method = request.method
        bodySize = request.bodySize
        url = request.url?.let(::crashReportUrl)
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
