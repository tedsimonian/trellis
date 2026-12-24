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
)

enum class TodayPageKind {
    TaskOpen,
    WrittenTasksDone,
    OfflineMoreTasks,
}

data class DayWeather(
    val word: String,
    val temperatureC: Double,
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
 * Builds today's journal page from released tasks. One pending task is shown. Answered tasks stay
 * off the page.
 *
 * @param pending released tasks still waiting, in the order the page should offer them
 * @param offline true when the phone has no signal
 */
fun todayPageFrom(
    day: String,
    weather: DayWeather?,
    pending: List<JournalTask>,
    offline: Boolean,
): TodayPage {
    val open = pending.filter { it.status == TASK_STATUS_RELEASED }
    val task = open.firstOrNull()
    val kind =
        when {
            task != null -> TodayPageKind.TaskOpen
            offline -> TodayPageKind.OfflineMoreTasks
            else -> TodayPageKind.WrittenTasksDone
        }
    return TodayPage(
        day = day,
        weather = weather,
        task = task,
        anotherTaskWaiting = open.size > 1,
        kind = kind,
        offline = offline,
    )
}
