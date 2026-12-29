package app.trellis

const val PENDING_TASK_NOTICE_DELAY_SECONDS = 8

/**
 * Names the task a local notice should carry. A task answered already, or written for another day,
 * stays off the notice.
 *
 * @returns the first waiting headline, or null when nothing is waiting on this garden day
 */
fun pendingTaskNoticeHeadline(
    day: String,
    held: HeldPage,
): String? =
    tasksOn(day, held)
        .firstOrNull()
        ?.headline
        ?.trim()
        ?.takeIf { it.isNotEmpty() }
