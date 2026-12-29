package app.trellis

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNull
import kotlin.test.assertTrue

private const val TODAY = "2026-12-22"

private const val YESTERDAY = "2026-12-21"

class JournalTaskTest {
    @Test
    fun todayShowsOneTaskAndSaysWhenAnotherWaits() {
        val today = GardenToday(TODAY, DayWeather(WEATHER_SUNNY, 18.0), offline = false, askedAccount = true)
        val page = todayPageFrom(today, pageWrittenFor(TODAY, "cover", "water"))
        assertEquals(TodayPageKind.TaskOpen, page.kind)
        assertEquals("cover", page.task?.id)
        assertTrue(page.anotherTaskWaiting)
        assertEquals(WEATHER_SUNNY, page.weather?.word)
    }

    @Test
    fun theNextTaskReplacesTheOneAnswered() {
        val afterOne = pageWithoutTask(pageWrittenFor(TODAY, "cover", "water"), "cover")
        val second = todayPageFrom(online(), afterOne)
        assertEquals("water", second.task?.id)
        assertFalse(second.anotherTaskWaiting)
        assertEquals(TodayPageKind.WrittenTasksDone, todayPageFrom(online(), pageWithoutTask(afterOne, "water")).kind)
    }

    @Test
    fun aFrostTaskFromLastNightIsNeverShownAsTonights() {
        val lastNight = pageWrittenFor(YESTERDAY, "frost")
        assertEquals(TodayPageKind.TaskOpen, todayPageFrom(online(YESTERDAY), lastNight).kind)
        for (today in listOf(online(), offline())) {
            val page = todayPageFrom(today, lastNight)
            assertNull(page.task)
            assertFalse(page.anotherTaskWaiting)
        }
    }

    @Test
    fun tasksAreDoneOnlyWhenTodaysPageWasWritten() {
        val notWritten = heldPageFrom(TodayRead(day = null, weather = null, tasks = emptyList()), TODAY, marks = emptyList())
        assertEquals(TodayPageKind.WrittenTasksDone, todayPageFrom(online(), pageWrittenFor(TODAY)).kind)
        assertEquals(TodayPageKind.NotWrittenYet, todayPageFrom(online(), notWritten).kind)
        assertEquals(TodayPageKind.CouldNotLoad, todayPageFrom(online(), pageWrittenFor(YESTERDAY)).kind)
        assertEquals(TodayPageKind.CouldNotLoad, todayPageFrom(offline(), notWritten).kind)
    }

    @Test
    fun aFailureIsNamedOnlyAfterTheAccountWasAsked() {
        assertEquals(TodayPageKind.AskingAccount, todayPageFrom(online().copy(askedAccount = false), HeldPage()).kind)
        assertEquals(TodayPageKind.CouldNotLoad, todayPageFrom(online(), HeldPage()).kind)
    }

    @Test
    fun todaysPageStillWorksOffline() {
        assertEquals("cover", todayPageFrom(offline(), pageWrittenFor(TODAY, "cover")).task?.id)
        assertEquals(TodayPageKind.WrittenTasksDone, todayPageFrom(offline(), pageWrittenFor(TODAY)).kind)
        assertEquals(TodayPageKind.CouldNotLoad, todayPageFrom(offline(), HeldPage()).kind)
    }

    @Test
    fun onlyAMissingPageIsAskedForAgain() {
        assertEquals(
            listOf(TodayPageKind.NotWrittenYet, TodayPageKind.CouldNotLoad),
            TodayPageKind.entries.filter(::awaitsPage),
        )
    }

    private fun online(day: String = TODAY): GardenToday = GardenToday(day, weather = null, offline = false, askedAccount = true)

    private fun offline(): GardenToday = online().copy(offline = true)
}

internal fun pageWrittenFor(
    day: String,
    vararg taskIds: String,
): HeldPage = HeldPage(askedFor = day, writtenFor = day, tasks = taskIds.map(::sampleJournalTask))

internal fun sampleJournalTask(id: String): JournalTask =
    JournalTask(
        id = id,
        spaceId = "space-1",
        plantingId = "planting-1",
        headline = "Cover the seedlings",
        body = "A cold night is coming.",
        instructions = "Put the cover on before dark.",
        successCriterion = "The seedlings are covered.",
        templateId = "frost.protect",
        status = TASK_STATUS_RELEASED,
        windowStart = "2026-12-22T00:00:00Z",
        windowEnd = "2026-12-23T00:00:00Z",
        weatherDependent = true,
        diaryHeadline = null,
        diaryNote = null,
    )
