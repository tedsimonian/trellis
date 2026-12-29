package app.trellis

private val ACCOUNT_TASK_ID = Regex("[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}")

data class TodayRead(
    val day: String?,
    val weather: DayWeather?,
    val tasks: List<JournalTask>,
)

data class AnsweredTask(
    val taskId: String,
    val wording: String,
    val outcome: String,
    val reason: String?,
    val note: String?,
)

data class AnsweredDay(
    val day: String,
    val weather: DayWeather?,
    val answers: List<AnsweredTask>,
)

data class OlderDays(
    val days: List<AnsweredDay>,
    val reachedFirst: Boolean,
)

/**
 * Reads the body of today's page. A day with no page yet has no day and no tasks, whether the garden
 * is too new or was never saved: the ledger's `gardenOnAccount` says which. A body that is not a
 * page answers null.
 */
internal fun todayReadFrom(body: String): TodayRead? {
    val fields = parseJson(body)?.asObject() ?: return null
    if (fields["page"] is JsonValue.Null) return TodayRead(day = null, weather = null, tasks = emptyList())
    val page = fields.objectField("page") ?: return null
    val day = page.stringField("local_date") ?: return null
    val tasks = page.arrayField("tasks") ?: return null
    return TodayRead(
        day = day,
        weather = dayWeatherIn(page),
        tasks = tasks.mapNotNull { it.asObject()?.let { task -> pageTaskIn(task, day) } },
    )
}

internal fun answeredDaysFrom(body: String): List<AnsweredDay>? =
    parseJson(body)?.asObject()?.arrayField("days")?.map { row ->
        row.asObject()?.let(::answeredDayIn) ?: return null
    }

/**
 * Reads every answered day older than the oldest one this phone holds, a page at a time. A lost
 * connection keeps the pages already read, and the next try goes on from there.
 *
 * @param oldestHeld the oldest day on this phone, or null when it holds none
 */
fun readDaysBefore(
    account: AccountApi,
    oldestHeld: String?,
): OlderDays {
    val days = mutableListOf<AnsweredDay>()
    var before = oldestHeld
    while (true) {
        val page = account.readAnsweredDays(before) ?: return OlderDays(days, reachedFirst = false)
        if (page.isEmpty()) return OlderDays(days, reachedFirst = true)
        days += page
        before = page.minOf { it.day }
    }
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
 * True when this answer belongs to a task the account made. A task an earlier build made up has no
 * account id.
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
        actionName = fields.stringField("action_name"),
    )
}

private fun answeredDayIn(fields: Map<String, JsonValue>): AnsweredDay? {
    val answers = fields.arrayField("answers") ?: return null
    return AnsweredDay(
        day = fields.stringField("local_date") ?: return null,
        weather = dayWeatherIn(fields),
        answers = answers.mapNotNull { it.asObject()?.let(::answeredTaskIn) },
    )
}

private fun answeredTaskIn(fields: Map<String, JsonValue>): AnsweredTask? {
    return AnsweredTask(
        taskId = fields.stringField("task_id") ?: return null,
        wording = fields.stringField("wording") ?: return null,
        outcome = fields.stringField("outcome") ?: return null,
        reason = fields.stringField("reason"),
        note = fields.stringField("note"),
    )
}

private fun dayWeatherIn(fields: Map<String, JsonValue>): DayWeather? {
    return DayWeather(
        word = fields.stringField("weather_word") ?: return null,
        temperatureC = fields.numberField("temperature_c") ?: return null,
    )
}
