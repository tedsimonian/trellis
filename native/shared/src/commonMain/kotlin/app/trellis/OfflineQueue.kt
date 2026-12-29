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
 * Writes the JSON `record_answer` expects. A done answer needs the day it counts for and how the
 * gardener named that day.
 */
fun answerRecordJson(mark: OfflineMark): String {
    val fields =
        mutableMapOf<String, JsonValue>(
            "task_key" to jsonStringValue(mark.taskKey),
            "occurred_at" to jsonStringValue(mark.occurredAt),
            "answer" to jsonStringValue(mark.answer),
            "answered_on" to jsonStringValue(mark.answeredOn),
        )
    if (mark.answer == ANSWER_DONE) {
        fields["effective_on"] = jsonStringValue(mark.answeredOn)
        fields["source"] = jsonStringValue(ANSWER_SOURCE_JUST_NOW)
    }
    return encodeJson(jsonObject(fields))
}

/**
 * Says whether a queued answer still has to reach the garden. An expired session answers 401, which
 * a refresh cures. Any other refusal is final, because sending the same answer again cannot change
 * it.
 */
fun mustSendAgain(response: HttpResponse?): Boolean {
    if (response == null) return true
    return response.status in PASSING_FAILURES || response.status >= SERVER_FAILURE_MIN
}

private const val ANSWER_SOURCE_JUST_NOW = "just-now"
private const val UNAUTHORIZED = 401
private const val REQUEST_TIMEOUT = 408
private const val TOO_MANY_REQUESTS = 429
private const val SERVER_FAILURE_MIN = 500
private val PASSING_FAILURES = setOf(UNAUTHORIZED, REQUEST_TIMEOUT, TOO_MANY_REQUESTS)
