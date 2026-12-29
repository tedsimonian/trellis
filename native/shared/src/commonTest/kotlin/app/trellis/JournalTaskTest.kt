package app.trellis

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNull
import kotlin.test.assertTrue

class JournalTaskTest {
    @Test
    fun todayShowsOneReleasedTaskAndSaysWhenAnotherWaits() {
        val page =
            todayPageFrom(
                day = "2026-12-22",
                weather = DayWeather(WEATHER_SUNNY, 18.0),
                pending = listOf(sampleJournalTask("cover"), sampleJournalTask("water")),
                offline = false,
                answeredToday = false,
            )
        assertEquals(TodayPageKind.TaskOpen, page.kind)
        assertEquals("cover", page.task?.id)
        assertTrue(page.anotherTaskWaiting)
        assertEquals(WEATHER_SUNNY, page.weather?.word)
    }

    @Test
    fun answeredTasksStayOffThePage() {
        val done = sampleJournalTask("cover").copy(status = TASK_STATUS_COMPLETED)
        val page = todayPageFrom("2026-12-22", null, listOf(done), offline = false, answeredToday = true)
        assertEquals(TodayPageKind.WrittenTasksDone, page.kind)
        assertNull(page.task)
        assertFalse(page.anotherTaskWaiting)
    }

    @Test
    fun anEmptyDayWithNoAnswerSaysNothingIsWritten() {
        val page = todayPageFrom("2026-12-22", null, emptyList(), offline = false, answeredToday = false)
        assertEquals(TodayPageKind.NoTasksToday, page.kind)
        assertNull(page.task)
    }

    @Test
    fun offlineWithNothingPendingCouldNotLoad() {
        val page = todayPageFrom("2026-12-22", null, emptyList(), offline = true, answeredToday = false)
        assertEquals(TodayPageKind.CouldNotLoad, page.kind)
        assertTrue(page.offline)
    }
}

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
