package app.trellis.android

import android.Manifest
import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import app.trellis.PENDING_TASK_NOTICE_DELAY_SECONDS

const val TASK_NOTICE_CHANNEL = "garden-tasks"

const val TASK_NOTICE_ID = 41

const val TASK_NOTICE_ACTION = "app.trellis.android.PENDING_TASK_NOTICE"

const val TASK_NOTICE_HEADLINE = "headline"

private const val MILLIS_PER_SECOND = 1_000L

/**
 * True when this phone may show a notice. Android 13 asks first; older phones already allow it.
 */
fun noticePermissionGranted(context: Context): Boolean {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return true
    return context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) ==
        PackageManager.PERMISSION_GRANTED
}

/**
 * True when the notifications switch must ask before a notice can fire.
 */
fun noticePermissionNeeded(context: Context): Boolean =
    Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && !noticePermissionGranted(context)

/**
 * Schedules a local notice for a pending task already stored on the phone. A missing headline
 * cancels any notice already waiting. Nothing here talks to a server.
 *
 * @param headline the pending task already on the phone, or null when none is waiting
 */
fun schedulePendingTaskNotice(
    context: Context,
    headline: String?,
) {
    cancelPendingTaskNotice(context)
    val body = headline?.trim().orEmpty()
    if (body.isEmpty() || !noticePermissionGranted(context)) return
    ensureNoticeChannel(context)
    val alarm = context.getSystemService(AlarmManager::class.java)
    alarm.setAndAllowWhileIdle(
        AlarmManager.RTC_WAKEUP,
        System.currentTimeMillis() + PENDING_TASK_NOTICE_DELAY_SECONDS * MILLIS_PER_SECOND,
        noticeIntent(context, body),
    )
}

/**
 * Drops a waiting local notice when notifications are off or no task remains.
 */
fun cancelPendingTaskNotice(context: Context) {
    val alarm = context.getSystemService(AlarmManager::class.java)
    alarm.cancel(noticeIntent(context, ""))
    context.getSystemService(NotificationManager::class.java).cancel(TASK_NOTICE_ID)
}

/**
 * Shows the local notice for the pending task named in the alarm.
 *
 * @param headline the pending task already on the phone
 */
fun showPendingTaskNotice(
    context: Context,
    headline: String,
) {
    if (!noticePermissionGranted(context) || headline.isBlank()) return
    ensureNoticeChannel(context)
    val notice =
        Notification
            .Builder(context, TASK_NOTICE_CHANNEL)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle(context.getString(R.string.app_name))
            .setContentText(headline)
            .setStyle(Notification.BigTextStyle().bigText(headline))
            .setAutoCancel(true)
            .build()
    context
        .getSystemService(NotificationManager::class.java)
        .notify(TASK_NOTICE_ID, notice)
}

private fun noticeIntent(
    context: Context,
    headline: String,
): PendingIntent {
    val intent =
        Intent(context, TaskNoticeReceiver::class.java)
            .setAction(TASK_NOTICE_ACTION)
            .putExtra(TASK_NOTICE_HEADLINE, headline)
    return PendingIntent.getBroadcast(
        context,
        TASK_NOTICE_ID,
        intent,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
}

private fun ensureNoticeChannel(context: Context) {
    val manager = context.getSystemService(NotificationManager::class.java)
    val channel =
        NotificationChannel(
            TASK_NOTICE_CHANNEL,
            context.getString(R.string.notifications),
            NotificationManager.IMPORTANCE_DEFAULT,
        )
    manager.createNotificationChannel(channel)
}
