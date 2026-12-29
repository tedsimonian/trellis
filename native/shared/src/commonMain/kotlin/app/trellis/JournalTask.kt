package app.trellis

const val TASK_STATUS_PENDING = "pending"

const val TASK_STATUS_RELEASED = "released"

const val TASK_STATUS_COMPLETED = "completed"

const val TASK_STATUS_CANCELLED = "cancelled"

const val TASK_STATUS_EXPIRED = "expired"

data class JournalTask(
    val id: String,
    val spaceId: String,
    val plantingId: String?,
    val headline: String,
    val body: String,
    val instructions: String,
    val successCriterion: String,
    val templateId: String,
    val status: String,
    val windowStart: String,
    val windowEnd: String,
    val weatherDependent: Boolean,
    val diaryHeadline: String?,
    val diaryNote: String?,
    val actionName: String? = null,
)

enum class TodayPageKind {
    TaskOpen,
    WrittenTasksDone,
    NotWrittenYet,
    AskingAccount,
    CouldNotLoad,
}

data class DayWeather(
    val word: String,
    val temperatureC: Double,
)

data class GardenToday(
    val day: String,
    val weather: DayWeather?,
    val offline: Boolean,
    val askedAccount: Boolean,
)

data class TodayPage(
    val day: String,
    val weather: DayWeather?,
    val task: JournalTask?,
    val anotherTaskWaiting: Boolean,
    val kind: TodayPageKind,
    val offline: Boolean,
)

data class DiaryDay(
    val day: String,
    val line: String,
)

data class PastDayPage(
    val day: String,
    val weather: DayWeather?,
    val written: List<String>,
    val answers: List<String>,
)

/**
 * Builds today's journal page from the page this phone holds. One task is shown. Answered tasks, and
 * tasks written for another day, stay off it.
 */
fun todayPageFrom(
    today: GardenToday,
    held: HeldPage,
): TodayPage {
    val open = tasksOn(today.day, held)
    return TodayPage(
        day = today.day,
        weather = today.weather,
        task = open.firstOrNull(),
        anotherTaskWaiting = open.size > 1,
        kind = if (open.isEmpty()) emptyPageKind(today, held) else TodayPageKind.TaskOpen,
        offline = today.offline,
    )
}

/**
 * True when a later read can still bring today's first page, so the phone should ask again.
 */
fun awaitsPage(kind: TodayPageKind): Boolean = kind == TodayPageKind.NotWrittenYet || kind == TodayPageKind.CouldNotLoad

/**
 * Names why today's page holds no task. Only a page written for today can say its tasks are done.
 * Only the account can say that nothing is written yet, and that answer is not trusted offline,
 * because the page can have been written since.
 */
private fun emptyPageKind(
    today: GardenToday,
    held: HeldPage,
): TodayPageKind =
    when {
        held.writtenFor == today.day -> TodayPageKind.WrittenTasksDone
        today.offline -> TodayPageKind.CouldNotLoad
        held.askedFor == today.day -> TodayPageKind.NotWrittenYet
        today.askedAccount -> TodayPageKind.CouldNotLoad
        else -> TodayPageKind.AskingAccount
    }
