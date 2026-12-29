package app.trellis

const val ANSWER_DONE = "done"

const val ANSWER_DECLINED = "declined"

const val ANSWER_NOT_TODAY = "not-today"

const val ANSWER_NOT_YET = "not-yet"

data class OfflineMark(
    val taskKey: String,
    val occurredAt: String,
    val answer: String,
    val answeredOn: String,
    val note: String?,
    val photoPath: String?,
    val synced: Boolean,
    val reason: String? = null,
)

class OfflineQueue {
    private val marks = mutableListOf<OfflineMark>()

    fun enqueue(mark: OfflineMark) {
        marks += mark.copy(synced = false)
    }

    fun pending(): List<OfflineMark> = marks.filter { !it.synced }

    /**
     * Marks one queued answer as synced. A mark already synced stays synced.
     */
    fun markSynced(
        taskKey: String,
        occurredAt: String,
    ) {
        val index =
            marks.indexOfFirst { it.taskKey == taskKey && it.occurredAt == occurredAt && !it.synced }
        if (index < 0) return
        marks[index] = marks[index].copy(synced = true)
    }

    fun snapshot(): List<OfflineMark> = marks.toList()

    fun restore(stored: List<OfflineMark>) {
        marks.clear()
        marks.addAll(stored)
    }
}

/**
 * Picks the outcome a reason stands for. Too little time only puts the job off, so it can come back.
 * Any other reason turns the job down.
 *
 * @param notEnoughTime the words this phone shows for that choice
 */
fun notDoneOutcome(
    reason: String,
    notEnoughTime: String,
): String = if (reason == notEnoughTime) ANSWER_NOT_TODAY else ANSWER_DECLINED
