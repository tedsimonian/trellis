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
import app.trellis.MISSED_TASK_REMINDER_DELAY_SECONDS
import app.trellis.PlannedTaskReminder
import app.trellis.android.garden.AndroidSessionStore
import app.trellis.android.garden.GardenDisk
import app.trellis.android.garden.PhoneBook
import app.trellis.plannedTaskReminders
import app.trellis.reminderSentKey
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId
import java.time.ZonedDateTime

const val TASK_NOTICE_CHANNEL = "garden-tasks"

const val TASK_NOTICE_ACTION = "app.trellis.android.PENDING_TASK_NOTICE"

const val TASK_NOTICE_HEADLINE = "headline"

const val TASK_NOTICE_TASK_ID = "taskId"

const val TASK_NOTICE_DAY = "day"

private const val MILLIS_PER_SECOND = 1_000L

private const val NOTICE_PREFS = "trellis.notices"

private const val SENT_KEY = "sent"

private const val IDS_KEY = "ids"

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
 * Rebuilds today's local reminders from the garden book already stored on the phone.
 */
fun syncStoredTaskReminders(context: Context) {
    syncTaskReminders(
        context,
        GardenDisk(context).read(),
        AndroidSessionStore(context).read() != null,
    )
}

/**
 * Cancels waiting reminders and, when notices are on, schedules one for each open physical task.
 */
fun syncTaskReminders(
    context: Context,
    book: PhoneBook,
    signedIn: Boolean,
) {
    cancelScheduledReminders(context)
    if (!signedIn || !book.settings.notificationsOn || !noticePermissionGranted(context)) return
    val day = gardenDay(book)
    val planned = plannedTaskReminders(book.pending, day, book.todayIso, sentReminderKeys(context))
    planned.forEach { reminder ->
        scheduleTaskReminder(context, reminder, gardenZone(book))
    }
    storeScheduledIds(context, planned.map { it.taskId })
}

/**
 * Drops every waiting local reminder and any notice already shown.
 */
fun cancelPendingTaskNotice(context: Context) {
    cancelScheduledReminders(context)
}

/**
 * Records that this task already reminded today, then shows the notice.
 */
fun showPendingTaskNotice(
    context: Context,
    taskId: String,
    day: String,
    headline: String,
) {
    if (!noticePermissionGranted(context) || headline.isBlank()) return
    markReminderSent(context, taskId, day)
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
        .notify(noticeId(taskId), notice)
}

private fun scheduleTaskReminder(
    context: Context,
    reminder: PlannedTaskReminder,
    zone: ZoneId,
) {
    ensureNoticeChannel(context)
    val alarm = context.getSystemService(AlarmManager::class.java)
    alarm.setAndAllowWhileIdle(
        AlarmManager.RTC_WAKEUP,
        reminderFireAt(reminder, zone),
        noticeIntent(context, reminder),
    )
}

private fun reminderFireAt(
    reminder: PlannedTaskReminder,
    zone: ZoneId,
): Long {
    val planned =
        ZonedDateTime
            .of(LocalDate.parse(reminder.day), LocalTime.of(reminder.hour, 0), zone)
            .toInstant()
            .toEpochMilli()
    val now = System.currentTimeMillis()
    if (planned > now) return planned
    return now + MISSED_TASK_REMINDER_DELAY_SECONDS * MILLIS_PER_SECOND
}

fun gardenTodayIso(book: PhoneBook): String = LocalDate.now(gardenZone(book)).toString()

private fun gardenDay(book: PhoneBook): String = gardenTodayIso(book)

private fun gardenZone(book: PhoneBook): ZoneId {
    val named =
        book.setup.location
            ?.timezone
            ?.trim()
            .orEmpty()
    return runCatching { if (named.isEmpty()) ZoneId.systemDefault() else ZoneId.of(named) }
        .getOrDefault(ZoneId.systemDefault())
}

private fun cancelScheduledReminders(context: Context) {
    val alarm = context.getSystemService(AlarmManager::class.java)
    val manager = context.getSystemService(NotificationManager::class.java)
    scheduledIds(context).forEach { taskId ->
        alarm.cancel(noticeIntent(context, taskId, "", ""))
        manager.cancel(noticeId(taskId))
    }
    storeScheduledIds(context, emptyList())
}

private fun noticeIntent(
    context: Context,
    reminder: PlannedTaskReminder,
): PendingIntent = noticeIntent(context, reminder.taskId, reminder.day, reminder.headline)

private fun noticeIntent(
    context: Context,
    taskId: String,
    day: String,
    headline: String,
): PendingIntent {
    val intent =
        Intent(context, TaskNoticeReceiver::class.java)
            .setAction(TASK_NOTICE_ACTION)
            .putExtra(TASK_NOTICE_TASK_ID, taskId)
            .putExtra(TASK_NOTICE_DAY, day)
            .putExtra(TASK_NOTICE_HEADLINE, headline)
    return PendingIntent.getBroadcast(
        context,
        noticeId(taskId),
        intent,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
}

private fun noticeId(taskId: String): Int = taskId.hashCode() and Int.MAX_VALUE

private fun sentReminderKeys(context: Context): Set<String> = noticePrefs(context).getStringSet(SENT_KEY, emptySet()).orEmpty()

private fun markReminderSent(
    context: Context,
    taskId: String,
    day: String,
) {
    val next = sentReminderKeys(context) + reminderSentKey(taskId, day)
    noticePrefs(context).edit().putStringSet(SENT_KEY, next).apply()
}

private fun scheduledIds(context: Context): Set<String> = noticePrefs(context).getStringSet(IDS_KEY, emptySet()).orEmpty()

private fun storeScheduledIds(
    context: Context,
    ids: List<String>,
) {
    noticePrefs(context).edit().putStringSet(IDS_KEY, ids.toSet()).apply()
}

private fun noticePrefs(context: Context) = context.getSharedPreferences(NOTICE_PREFS, Context.MODE_PRIVATE)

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
