package app.trellis.android.garden

import app.trellis.ANSWER_DONE
import app.trellis.AnsweredDay
import app.trellis.AnsweredTask
import app.trellis.DayWeather
import app.trellis.DraftContainer
import app.trellis.DraftPlant
import app.trellis.HeldPage
import app.trellis.JournalTask
import app.trellis.JournalUnits
import app.trellis.LengthUnit
import app.trellis.OfflineMark
import app.trellis.PhoneGarden
import app.trellis.SetupDraft
import app.trellis.TIME_A_WEEK
import app.trellis.TIME_HOUR
import app.trellis.TIME_ONCE_A_WEEK
import app.trellis.TemperatureUnit
import app.trellis.TodayRead
import app.trellis.accountWord
import app.trellis.heldPageFrom
import app.trellis.pageWithoutTask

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

private val IMPERIAL_COUNTRIES = setOf("US", "LR", "MM")

fun PhoneBook.drafts(): List<SetupDraft> = extraSetups + setup

fun PhoneBook.withDrafts(drafts: List<SetupDraft>): PhoneBook = copy(setup = drafts.last(), extraSetups = drafts.dropLast(1))

fun PhoneBook.phoneGarden(): PhoneGarden = PhoneGarden(if (gardenSaved) drafts() else emptyList(), ledger)

/**
 * Puts the plant the gardener chose where the unknown one stood, with the same container and start.
 */
fun PhoneBook.withPlantReplaced(
    earlierName: String,
    chosen: DraftPlant,
): PhoneBook {
    val alreadyHeld = drafts().any { draft -> draft.plants.any { it.name == chosen.name } }
    val replaced =
        drafts().map { draft ->
            draft.copy(
                plants =
                    draft.plants.mapNotNull { plant ->
                        when {
                            plant.name != earlierName -> {
                                plant
                            }

                            alreadyHeld -> {
                                null
                            }

                            else -> {
                                plant.copy(
                                    cropSlug = chosen.cropSlug,
                                    name = chosen.name,
                                    startMethod = chosen.startMethod ?: plant.startMethod,
                                    startedAsNote = if (chosen.startMethod == null) plant.startedAsNote else chosen.startedAsNote,
                                )
                            }
                        }
                    },
            )
        }
    return withDrafts(replaced)
}

/**
 * Reads a book from a build that stored "once a week" as minutes a week, and kept the choice apart.
 */
fun PhoneBook.withTimeAsChosen(): PhoneBook {
    if (timeChoice != TimeChoice.OnceAWeek || setup.timePeriod != TIME_A_WEEK) return this
    return copy(setup = setup.copy(timePeriod = TIME_ONCE_A_WEEK))
}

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
        timeChoice = timeChoiceOf(newest) ?: timeChoice,
        settings = if (gardenSaved) settings else settings.copy(units = unitsFor(newest.location?.country)),
    )
}

fun PhoneBook.withoutGarden(): PhoneBook =
    copy(
        setup = SetupDraft(),
        extraSetups = emptyList(),
        gardenSaved = false,
        today = HeldPage(),
        diary = emptyList(),
        photos = emptyList(),
        weather = null,
        weatherDay = "",
    )

/**
 * Answers null when the weather this phone holds is another day's.
 */
fun PhoneBook.weatherOn(day: String): DayWeather? = weather.takeIf { weatherDay == day }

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
            weather = weatherOn(mark.answeredOn) ?: held?.weather,
            written = listOf(task.diaryHeadline ?: task.headline) + held?.written.orEmpty(),
            answers = listOf(line) + held?.answers.orEmpty(),
            notes = listOfNotNull(mark.note) + held?.notes.orEmpty(),
        )
    return copy(
        today = pageWithoutTask(today, task.id),
        diary = (diary.filter { it.day != mark.answeredOn } + page).sortedByDescending { it.day },
    )
}

/**
 * Holds what the account answered about today. The phone's own weather reading for that day wins,
 * because it is newer.
 *
 * @param askedFor the garden's day when the phone asked
 */
fun PhoneBook.withToday(
    read: TodayRead,
    askedFor: String,
    marks: List<OfflineMark>,
): PhoneBook {
    val held = copy(today = heldPageFrom(read, askedFor, marks))
    val pageDay = read.day ?: return held
    if (read.weather == null || weatherOn(pageDay) != null) return held
    return held.copy(weather = read.weather, weatherDay = pageDay)
}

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
        notes = day.notes,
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

private fun timeChoiceOf(draft: SetupDraft): TimeChoice? =
    when {
        draft.timeAmount == null -> null
        draft.timePeriod == TIME_ONCE_A_WEEK -> TimeChoice.OnceAWeek
        draft.timePeriod == TIME_A_WEEK -> TimeChoice.MinutesAWeek
        draft.timeUnit == TIME_HOUR -> TimeChoice.HoursADay
        else -> TimeChoice.MinutesADay
    }
