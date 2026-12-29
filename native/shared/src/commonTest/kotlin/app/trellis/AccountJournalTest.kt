package app.trellis

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNull
import kotlin.test.assertTrue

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
        assertEquals("Rained all day", day.answers.single().note)
    }

    @Test
    fun olderDaysAreReadPageByPageToTheFirst() {
        val older = readDaysBefore(accountWith(DaysHttp(DAYS_ANSWERED)), oldestHeld = DAYS_ANSWERED[1])
        assertEquals(DAYS_ANSWERED.drop(2), older.days.map { it.day })
        assertTrue(older.reachedFirst)
    }

    @Test
    fun aLostConnectionKeepsTheOlderDaysAlreadyRead() {
        val older = readDaysBefore(accountWith(DaysHttp(DAYS_ANSWERED, pagesBeforeSignalIsLost = 1)), oldestHeld = null)
        assertEquals(DAYS_ANSWERED.take(DAYS_PER_PAGE), older.days.map { it.day })
        assertFalse(older.reachedFirst)
    }

    private fun accountWith(http: HttpCall): AccountApi = AccountApi(ApiClient("https://example.test", http), "session-token")
}

private const val DAYS_PER_PAGE = 2

private val DAYS_ANSWERED = listOf("2026-12-28", "2026-12-27", "2026-12-20", "2026-11-02", "2026-10-30")

private class DaysHttp(
    private val days: List<String>,
    private var pagesBeforeSignalIsLost: Int = Int.MAX_VALUE,
) : HttpCall {
    override fun send(request: HttpRequest): HttpResponse? {
        if (pagesBeforeSignalIsLost-- == 0) return null
        val before = request.url.substringAfter("?before=", missingDelimiterValue = "9999")
        val page = days.filter { it < before }.take(DAYS_PER_PAGE)
        return HttpResponse(200, page.joinToString(",", "{\"days\":[", "]}") { "{\"local_date\":\"$it\",\"answers\":[]}" })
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
    "outcome":"declined","reason":"Not enough time","note":"Rained all day","answered_at":"2026-12-28T09:00:00Z"}]}]}"""
