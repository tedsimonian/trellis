package app.trellis

const val DAY_TASK_REMINDER_HOUR = 8

const val FROST_TASK_REMINDER_HOUR = 16

const val MISSED_TASK_REMINDER_DELAY_SECONDS = 60

private val PHYSICAL_TASK_MARKS =
    listOf("cover", "frost", "water", "move", "bring")

/**
 * A local reminder for one released physical task already stored on the phone.
 *
 * @param hour local hour in the garden time zone, on a 24-hour clock
 */
data class PlannedTaskReminder(
    val taskId: String,
    val headline: String,
    val day: String,
    val hour: Int,
)

/**
 * True when the gardener must do a physical job, such as covering, moving, or watering.
 */
fun isPhysicalGardenTask(task: JournalTask): Boolean {
    if (task.status != TASK_STATUS_RELEASED) return false
    val key = "${task.templateId} ${task.headline}".lowercase()
    return PHYSICAL_TASK_MARKS.any { mark -> mark in key }
}

/**
 * True when the job is a frost warning that needs time before dark.
 */
fun isFrostGardenTask(task: JournalTask): Boolean {
    val key = "${task.templateId} ${task.headline}".lowercase()
    if (task.templateId.startsWith("frost.")) return true
    return task.weatherDependent && ("frost" in key || "cover" in key || "bring" in key)
}

/**
 * Names the local reminders for today's released physical tasks. Answered tasks, check-ins, and
 * tasks already reminded today stay off the list.
 *
 * @param pending tasks already stored on the phone
 * @param day the garden's local calendar day
 * @param pageDay the day those stored tasks belong to
 * @param alreadySent keys of the form `taskId|day` that already fired
 */
fun plannedTaskReminders(
    pending: List<JournalTask>,
    day: String,
    pageDay: String,
    alreadySent: Set<String>,
): List<PlannedTaskReminder> {
    if (pageDay != day) return emptyList()
    return pending.mapNotNull { task ->
        val headline = task.headline.trim()
        if (!isPhysicalGardenTask(task) || headline.isEmpty()) return@mapNotNull null
        if (!taskFallsOnDay(task, day)) return@mapNotNull null
        if (reminderSentKey(task.id, day) in alreadySent) return@mapNotNull null
        PlannedTaskReminder(
            taskId = task.id,
            headline = headline,
            day = day,
            hour = if (isFrostGardenTask(task)) FROST_TASK_REMINDER_HOUR else DAY_TASK_REMINDER_HOUR,
        )
    }
}

/**
 * True when the task's window includes this garden day. A blank window belongs to the stored page day.
 */
fun taskFallsOnDay(
    task: JournalTask,
    day: String,
): Boolean {
    val start = task.windowStart.take(10)
    val end = task.windowEnd.take(10)
    if (start.isBlank() && end.isBlank()) return true
    if (start.isNotBlank() && day < start) return false
    if (end.isNotBlank() && day > end) return false
    return true
}

/**
 * Builds the stored key that keeps one task from reminding twice on the same day.
 */
fun reminderSentKey(
    taskId: String,
    day: String,
): String = "$taskId|$day"
