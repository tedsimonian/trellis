package app.trellis

data class HeldPage(
    val askedFor: String? = null,
    val writtenFor: String? = null,
    val tasks: List<JournalTask> = emptyList(),
)

/**
 * Keeps what the account answered about today. A day with no page yet drops the earlier page.
 *
 * @param askedFor the garden's day when the phone asked
 * @param marks answers this phone holds, which hide their tasks before the account knows them
 */
fun heldPageFrom(
    read: TodayRead,
    askedFor: String,
    marks: List<OfflineMark>,
): HeldPage =
    HeldPage(
        askedFor = read.day ?: askedFor,
        writtenFor = read.day,
        tasks = tasksStillOpen(read.tasks, marks),
    )

fun pageWithoutTask(
    held: HeldPage,
    taskId: String,
): HeldPage = held.copy(tasks = held.tasks.filter { it.id != taskId })

/**
 * Takes the tasks waiting on this garden day. Another day's page offers none, so a frost task never
 * shows on a night it was not written for.
 */
fun tasksOn(
    day: String,
    held: HeldPage,
): List<JournalTask> = if (held.writtenFor == day) held.tasks.filter { it.status == TASK_STATUS_RELEASED } else emptyList()

/**
 * Writes the page for storing on the phone. Both phones keep the same text.
 */
fun heldPageText(held: HeldPage): String =
    encodeJson(
        jsonObject(
            mapOf(
                "askedFor" to jsonTextOrNull(held.askedFor),
                "writtenFor" to jsonTextOrNull(held.writtenFor),
                "tasks" to JsonValue.Arr(held.tasks.map(::heldTaskJson)),
            ),
        ),
    )

/**
 * Reads a stored page. Text that is missing or cannot be read is a page never asked for.
 */
fun heldPageIn(text: String?): HeldPage {
    val fields = text?.let(::parseJson)?.asObject() ?: return HeldPage()
    return HeldPage(
        askedFor = fields.stringField("askedFor"),
        writtenFor = fields.stringField("writtenFor"),
        tasks = fields.arrayField("tasks").orEmpty().mapNotNull { it.asObject()?.let(::heldTaskIn) },
    )
}

private fun heldTaskJson(task: JournalTask): JsonValue =
    jsonObject(
        mapOf(
            "id" to jsonStringValue(task.id),
            "spaceId" to jsonStringValue(task.spaceId),
            "plantingId" to jsonTextOrNull(task.plantingId),
            "headline" to jsonStringValue(task.headline),
            "body" to jsonStringValue(task.body),
            "instructions" to jsonStringValue(task.instructions),
            "successCriterion" to jsonStringValue(task.successCriterion),
            "templateId" to jsonStringValue(task.templateId),
            "status" to jsonStringValue(task.status),
            "windowStart" to jsonStringValue(task.windowStart),
            "windowEnd" to jsonStringValue(task.windowEnd),
            "weatherDependent" to jsonBoolValue(task.weatherDependent),
            "diaryHeadline" to jsonTextOrNull(task.diaryHeadline),
            "diaryNote" to jsonTextOrNull(task.diaryNote),
            "actionName" to jsonTextOrNull(task.actionName),
        ),
    )

private fun heldTaskIn(fields: Map<String, JsonValue>): JournalTask? {
    return JournalTask(
        id = fields.stringField("id") ?: return null,
        spaceId = fields.stringField("spaceId").orEmpty(),
        plantingId = fields.stringField("plantingId"),
        headline = fields.stringField("headline") ?: return null,
        body = fields.stringField("body").orEmpty(),
        instructions = fields.stringField("instructions").orEmpty(),
        successCriterion = fields.stringField("successCriterion").orEmpty(),
        templateId = fields.stringField("templateId").orEmpty(),
        status = fields.stringField("status") ?: return null,
        windowStart = fields.stringField("windowStart").orEmpty(),
        windowEnd = fields.stringField("windowEnd").orEmpty(),
        weatherDependent = fields.booleanField("weatherDependent") ?: false,
        diaryHeadline = fields.stringField("diaryHeadline"),
        diaryNote = fields.stringField("diaryNote"),
        actionName = fields.stringField("actionName"),
    )
}
