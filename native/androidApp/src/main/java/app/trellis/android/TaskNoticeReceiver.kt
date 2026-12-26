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
        val headline = intent.getStringExtra(TASK_NOTICE_HEADLINE).orEmpty()
        showPendingTaskNotice(context, headline)
    }
}
