package app.trellis.android

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class TaskNoticeReceiver : BroadcastReceiver() {
    override fun onReceive(
        context: Context,
        intent: Intent,
    ) {
        if (intent.action != TASK_NOTICE_ACTION) return
        val taskId = intent.getStringExtra(TASK_NOTICE_TASK_ID).orEmpty()
        val day = intent.getStringExtra(TASK_NOTICE_DAY).orEmpty()
        val headline = intent.getStringExtra(TASK_NOTICE_HEADLINE).orEmpty()
        showPendingTaskNotice(context, taskId, day, headline)
    }
}

/**
 * Rebuilds today's reminders after a restart or a time-zone change.
 */
class TaskNoticeRestoreReceiver : BroadcastReceiver() {
    override fun onReceive(
        context: Context,
        intent: Intent,
    ) {
        val action = intent.action ?: return
        if (action != Intent.ACTION_BOOT_COMPLETED &&
            action != Intent.ACTION_TIMEZONE_CHANGED &&
            action != Intent.ACTION_TIME_CHANGED
        ) {
            return
        }
        syncStoredTaskReminders(context)
    }
}
