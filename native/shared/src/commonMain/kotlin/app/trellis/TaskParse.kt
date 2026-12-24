package app.trellis

/**
 * Reads released journal tasks from a PostgREST body. A row that cannot be read is dropped.
 */
fun journalTasksFrom(body: String): List<JournalTask>? {
    val rows = parseJson(body)?.asArray() ?: return null
    return rows.mapNotNull { row -> journalTaskFrom(row) }
}

internal fun journalTaskFrom(row: JsonValue): JournalTask? {
    val fields = row.asObject() ?: return null
    val id = fields.stringField("id") ?: return null
    val spaceId = fields.stringField("garden_space_id") ?: return null
    val headline = fields.stringField("headline") ?: return null
    val body = fields.stringField("card_body") ?: return null
    val instructions = fields.stringField("instructions") ?: return null
    val success = fields.stringField("success_criterion") ?: return null
    val templateId = fields.stringField("template_id") ?: return null
    val status = fields.stringField("status") ?: return null
    val windowStart = fields.stringField("window_start") ?: return null
    val windowEnd = fields.stringField("window_end") ?: return null
    val weather = fields.booleanField("weather_dependent") ?: return null
    return JournalTask(
        id = id,
        spaceId = spaceId,
        plantingId = fields.stringField("planting_id"),
        headline = headline,
        body = body,
        instructions = instructions,
        successCriterion = success,
        templateId = templateId,
        status = status,
        windowStart = windowStart,
        windowEnd = windowEnd,
        weatherDependent = weather,
        diaryHeadline = fields.stringField("diary_headline"),
        diaryNote = fields.stringField("diary_note"),
    )
}

data class StoredAnswer(
    val taskKey: String,
    val occurredAt: String,
    val answer: String,
    val answeredOn: String,
)

fun storedAnswersFrom(body: String): List<StoredAnswer>? {
    val rows = parseJson(body)?.asArray() ?: return null
    return rows.mapNotNull { row -> storedAnswerFrom(row) }
}

internal fun storedAnswerFrom(row: JsonValue): StoredAnswer? {
    val fields = row.asObject() ?: return null
    val taskKey = fields.stringField("task_key") ?: return null
    val occurredAt = fields.stringField("occurred_at") ?: return null
    val answer = fields.stringField("answer") ?: return null
    val answeredOn = fields.stringField("answered_on") ?: return null
    return StoredAnswer(taskKey, occurredAt, answer, answeredOn)
}

data class DiaryEntry(
    val id: String,
    val headline: String,
    val body: String,
    val occurredAt: String,
    val kind: String,
    val taskId: String?,
)

fun diaryEntriesFrom(body: String): List<DiaryEntry>? {
    val rows = parseJson(body)?.asArray() ?: return null
    return rows.mapNotNull { row -> diaryEntryFrom(row) }
}

internal fun diaryEntryFrom(row: JsonValue): DiaryEntry? {
    val fields = row.asObject() ?: return null
    val id = fields.stringField("id") ?: return null
    val headline = fields.stringField("headline") ?: return null
    val body = fields.stringField("body") ?: return null
    val occurredAt = fields.stringField("occurred_at") ?: return null
    val kind = fields.stringField("kind") ?: return null
    return DiaryEntry(
        id = id,
        headline = headline,
        body = body,
        occurredAt = occurredAt,
        kind = kind,
        taskId = fields.stringField("task_id"),
    )
}

/**
 * Groups diary lines into journal days, newest first. Each day keeps a short line of what was
 * written.
 */
fun diaryDaysFrom(entries: List<DiaryEntry>): List<DiaryDay> {
    val grouped = linkedMapOf<String, MutableList<DiaryEntry>>()
    for (entry in entries) {
        val day = entry.occurredAt.take(CALENDAR_DAY_LENGTH)
        grouped.getOrPut(day) { mutableListOf() }.add(entry)
    }
    return grouped.entries
        .sortedByDescending { it.key }
        .map { (day, lines) -> DiaryDay(day, lines.first().headline) }
}

private const val CALENDAR_DAY_LENGTH = 10
