package app.trellis

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull

class AccountJournalTest {
    @Test
    fun todaysPageOffersOnlyTasksNobodyAnswered() {
        val today = todayReadFrom(TODAY)!!
        val waiting =
            OfflineMark("task-2", "2026-12-29T09:00:00Z", ANSWER_DONE, "2026-12-29", note = null, photoPath = null, synced = false)
        assertEquals("2026-12-29", today.day)
        assertEquals(DayWeather("sunny", 21.5), today.weather)
        assertEquals(listOf("Water the basil"), tasksStillOpen(today.tasks, listOf(waiting)).map { it.headline })
    }

    @Test
    fun aDayWithNoPageIsNotAnUnreachableOne() {
        assertEquals(TodayRead(day = null, weather = null, tasks = emptyList()), todayReadFrom("""{"page":null}"""))
        assertNull(todayReadFrom("<html>"))
        assertNull(todayReadFrom("{}"))
    }

    @Test
    fun answeredDaysKeepTheReasonAndTheNote() {
        val day = answeredDaysFrom(DAYS)!!.single()
        assertNull(day.weather)
        assertEquals("Not enough time", day.answers.single().reason)
        assertEquals(listOf("Rained all day"), day.notes)
    }
}

private const val TODAY =
    """{"page":{"id":"p","local_date":"2026-12-29","weather_word":"sunny","temperature_c":21.5,"tasks":[
    {"id":"task-1","wording":"Water the basil","action_name":"water","status":"released","plant_id":"basil","catalogue_version":"v1"},
    {"id":"task-2","wording":"Thin the mint","action_name":"thin","status":"released","plant_id":"mint","catalogue_version":"v1"},
    {"id":"task-3","wording":"Sow the beans","action_name":"sow","status":"completed","plant_id":"bean","catalogue_version":"v1"}]}}"""

private const val DAYS =
    """{"days":[{"id":"p","local_date":"2026-12-28","weather_word":null,"temperature_c":null,
    "answers":[{"task_id":"task-0","wording":"Water the basil","action_name":"water","plant_id":"basil",
    "outcome":"declined","reason":"Not enough time","answered_at":"2026-12-28T09:00:00Z"}],
    "notes":[{"body":"Rained all day","written_at":"2026-12-28T09:00:00Z"}]}]}"""
