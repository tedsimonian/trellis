package app.trellis

const val PENDING_TASK_NOTICE_DELAY_SECONDS = 8

/**
 * Names the pending task a local notice should carry. Answered tasks stay off the notice.
 *
 * @param pending tasks already stored on the phone
 * @returns the first released headline, or null when nothing is waiting
 */
fun pendingTaskNoticeHeadline(pending: List<JournalTask>): String? =
    pending
        .firstOrNull { it.status == TASK_STATUS_RELEASED }
        ?.headline
        ?.trim()
        ?.takeIf { it.isNotEmpty() }
