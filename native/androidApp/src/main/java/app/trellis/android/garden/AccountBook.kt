package app.trellis.android.garden

import app.trellis.ANSWER_DONE
import app.trellis.AnsweredDay
import app.trellis.AnsweredTask
import app.trellis.DraftContainer
import app.trellis.JournalTask
import app.trellis.JournalUnits
import app.trellis.LengthUnit
import app.trellis.OfflineMark
import app.trellis.SetupDraft
import app.trellis.TemperatureUnit
import app.trellis.TodayRead
import app.trellis.accountWord
import app.trellis.tasksStillOpen

data class GivenAnswer(
    val taskId: String,
    val answer: String,
    val reason: String?,
    val note: String?,
    val day: String,
    val at: String,
)

const val LINE_DONE = "Did it."

const val LINE_NOT_DONE = "Not done."

private const val HOUR = "hour"

private const val WEEK = "week"

private val IMPERIAL_COUNTRIES = setOf("US", "LR", "MM")

fun PhoneBook.drafts(): List<SetupDraft> = extraSetups + setup

/**
 * Shows the garden the account holds. No garden puts setup back at its start and keeps the settings.
 */
fun PhoneBook.withGarden(drafts: List<SetupDraft>): PhoneBook {
    if (drafts.isEmpty()) return withoutGarden()
    val labelled = drafts.map(::labelledDraft)
    val newest = labelled.last()
    return copy(
        setup = newest,
        extraSetups = labelled.dropLast(1),
        gardenSaved = true,
        timeChoice = if (sameTime(newest, setup)) timeChoice else timeChoiceOf(newest) ?: timeChoice,
        settings = if (gardenSaved) settings else settings.copy(units = unitsFor(newest.location?.country)),
    )
}

fun PhoneBook.withoutGarden(): PhoneBook =
    copy(
        setup = SetupDraft(),
        extraSetups = emptyList(),
        gardenSaved = false,
        pending = emptyList(),
        diary = emptyList(),
        photos = emptyList(),
        weather = null,
        todayIso = "",
    )

/**
 * Takes the answered task off today's page and writes it on the day's diary page.
 */
fun PhoneBook.withAnswer(
    task: JournalTask,
    mark: OfflineMark,
): PhoneBook {
    val held = diary.find { it.day == mark.answeredOn }
    val line = if (mark.answer == ANSWER_DONE) LINE_DONE else mark.reason ?: LINE_NOT_DONE
    val page =
        CachedDiaryDay(
            day = mark.answeredOn,
            weather = weather,
            written = listOf(task.diaryHeadline ?: task.headline) + held?.written.orEmpty(),
            answers = listOf(line) + held?.answers.orEmpty(),
        )
    return copy(
        pending = pending.filter { it.id != task.id },
        diary = (diary.filter { it.day != mark.answeredOn } + page).sortedByDescending { it.day },
        todayIso = mark.answeredOn,
    )
}

/**
 * Shows today's page from the account. The phone's own weather reading wins, because it is newer.
 */
fun PhoneBook.withToday(
    today: TodayRead,
    marks: List<OfflineMark>,
): PhoneBook = copy(pending = tasksStillOpen(today.tasks, marks), weather = weather ?: today.weather)

/**
 * Adds the past days this phone does not hold. A day already here stays as the gardener left it.
 */
fun PhoneBook.withAnsweredDays(days: List<AnsweredDay>): PhoneBook {
    val held = diary.map { it.day }
    val added = days.filter { it.day !in held && it.answers.isNotEmpty() }.map(::diaryDayFrom)
    if (added.isEmpty()) return this
    return copy(diary = (diary + added).sortedByDescending { it.day })
}

fun unitsFor(country: String?): JournalUnits =
    if (country in IMPERIAL_COUNTRIES) {
        JournalUnits(TemperatureUnit.Fahrenheit, LengthUnit.Inches)
    } else {
        JournalUnits(TemperatureUnit.Celsius, LengthUnit.Centimetres)
    }

private fun diaryDayFrom(day: AnsweredDay): CachedDiaryDay =
    CachedDiaryDay(
        day = day.day,
        weather = day.weather,
        written = day.answers.map { it.wording },
        answers = day.answers.map(::answerLine),
    )

private fun answerLine(answer: AnsweredTask): String = if (answer.outcome == ANSWER_DONE) LINE_DONE else answer.reason ?: LINE_NOT_DONE

private fun labelledDraft(draft: SetupDraft): SetupDraft =
    draft.copy(
        outdoorsPlace = labelFor(draft.outdoorsPlace, OutdoorPlace.entries.map(::outdoorLabel)),
        greenhouseKind = labelFor(draft.greenhouseKind, GreenhouseKind.entries.map(::greenhouseLabel)),
        container = draft.container?.let(::labelledContainer),
        extraContainers = draft.extraContainers.map(::labelledContainer),
    )

private fun labelledContainer(container: DraftContainer): DraftContainer =
    container.copy(
        shape = labelFor(container.shape, CONTAINER_SHAPES),
        material = labelFor(container.material, CONTAINER_MATERIALS),
        place = labelFor(container.place, CONTAINER_PLACES),
    )

/**
 * Finds the label this phone shows for the account's word. A word this build does not know is kept
 * as it is.
 */
private fun labelFor(
    word: String?,
    labels: List<String>,
): String? = word?.let { held -> labels.find { accountWord(it) == accountWord(held) } ?: held }

/**
 * True when two drafts hold the same time. "Once a week" is stored as minutes a week, so the choice
 * on this phone must not be read back from an answer that did not change.
 */
private fun sameTime(
    one: SetupDraft,
    other: SetupDraft,
): Boolean = one.timeAmount == other.timeAmount && one.timeUnit == other.timeUnit && one.timePeriod == other.timePeriod

private fun timeChoiceOf(draft: SetupDraft): TimeChoice? =
    when {
        draft.timeAmount == null -> null
        draft.timePeriod == WEEK && draft.timeUnit == HOUR -> TimeChoice.OnceAWeek
        draft.timePeriod == WEEK -> TimeChoice.MinutesAWeek
        draft.timeUnit == HOUR -> TimeChoice.HoursADay
        else -> TimeChoice.MinutesADay
    }
