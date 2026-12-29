package app.trellis

private val ACCOUNT_TASK_ID = Regex("[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}")

data class TodayRead(
    val weather: DayWeather?,
    val tasks: List<JournalTask>,
    val pageWritten: Boolean,
)

data class AnsweredTask(
    val taskId: String,
    val wording: String,
    val outcome: String,
    val reason: String?,
)

data class AnsweredDay(
    val day: String,
    val weather: DayWeather?,
    val answers: List<AnsweredTask>,
    val notes: List<String>,
)

/**
 * Reads the body of today's page. A day with no page yet has no tasks and is not `pageWritten`,
 * whether the garden is too new or was never saved: the ledger's `gardenOnAccount` says which. A
 * body that is not a page answers null.
 */
internal fun todayReadFrom(body: String): TodayRead? {
    val fields = parseJson(body)?.asObject() ?: return null
    if (fields["page"] is JsonValue.Null) return TodayRead(weather = null, tasks = emptyList(), pageWritten = false)
    val page = fields.objectField("page") ?: return null
    val day = page.stringField("local_date") ?: return null
    val tasks = page.arrayField("tasks") ?: return null
    return TodayRead(
        weather = dayWeatherIn(page),
        tasks = tasks.mapNotNull { it.asObject()?.let { task -> pageTaskIn(task, day) } },
        pageWritten = true,
    )
}

internal fun answeredDaysFrom(body: String): List<AnsweredDay>? =
    parseJson(body)?.asObject()?.arrayField("days")?.map { row ->
        row.asObject()?.let(::answeredDayIn) ?: return null
    }

/**
 * Takes the tasks still to show. An answer waiting on this phone hides its task even though the
 * account does not know that answer yet.
 */
fun tasksStillOpen(
    tasks: List<JournalTask>,
    marks: List<OfflineMark>,
): List<JournalTask> {
    val answered = marks.map { it.taskKey }.toSet()
    return tasks.filter { it.status == TASK_STATUS_RELEASED && it.id !in answered }
}

/**
 * True when this answer belongs to a task the account made. An old sample task has no account id.
 */
fun isAccountAnswer(mark: OfflineMark): Boolean = ACCOUNT_TASK_ID.matches(mark.taskKey)

internal fun answerWriteJson(mark: OfflineMark): String =
    encodeJson(
        jsonObject(
            mapOf(
                "task_id" to jsonStringValue(mark.taskKey),
                "outcome" to jsonStringValue(mark.answer),
                "reason" to jsonTextOrNull(mark.reason),
                "note" to jsonTextOrNull(mark.note),
            ),
        ),
    )

private fun pageTaskIn(
    fields: Map<String, JsonValue>,
    day: String,
): JournalTask? {
    val wording = fields.stringField("wording") ?: return null
    return JournalTask(
        id = fields.stringField("id") ?: return null,
        spaceId = "",
        plantingId = null,
        headline = wording,
        body = fields.stringField("card_body").orEmpty(),
        instructions = fields.stringField("instructions").orEmpty(),
        successCriterion = fields.stringField("success_criterion").orEmpty(),
        templateId = "",
        status = fields.stringField("status") ?: return null,
        windowStart = day,
        windowEnd = day,
        weatherDependent = false,
        diaryHeadline = null,
        diaryNote = null,
    )
}

private fun answeredDayIn(fields: Map<String, JsonValue>): AnsweredDay? {
    val answers = fields.arrayField("answers") ?: return null
    return AnsweredDay(
        day = fields.stringField("local_date") ?: return null,
        weather = dayWeatherIn(fields),
        answers = answers.mapNotNull { it.asObject()?.let(::answeredTaskIn) },
        notes = fields.arrayField("notes").orEmpty().mapNotNull { it.asObject()?.stringField("body") },
    )
}

private fun answeredTaskIn(fields: Map<String, JsonValue>): AnsweredTask? {
    return AnsweredTask(
        taskId = fields.stringField("task_id") ?: return null,
        wording = fields.stringField("wording") ?: return null,
        outcome = fields.stringField("outcome") ?: return null,
        reason = fields.stringField("reason"),
    )
}

private fun dayWeatherIn(fields: Map<String, JsonValue>): DayWeather? {
    return DayWeather(
        word = fields.stringField("weather_word") ?: return null,
        temperatureC = fields.numberField("temperature_c") ?: return null,
    )
}
