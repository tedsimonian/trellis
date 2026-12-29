package app.trellis.android

import android.app.Application
import app.trellis.CRASH_REPORT_BREADCRUMB_KEYS
import app.trellis.CRASH_REPORT_CONTEXTS
import app.trellis.crashReportEnvironment
import app.trellis.crashReportErrorText
import app.trellis.crashReportUrl
import io.sentry.Breadcrumb
import io.sentry.SentryEvent
import io.sentry.SentryOptions
import io.sentry.android.core.SentryAndroid
import io.sentry.protocol.Message
import io.sentry.protocol.Request
import io.sentry.protocol.User

private const val ANDROID_SURFACE = "android"
private const val ADDRESS_KEY = "url"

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
        configureAndroidCrashReports(options, release)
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
