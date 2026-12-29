package app.trellis

import kotlin.test.Test
import kotlin.test.assertEquals

private const val TODAY = "2026-12-29"

class HeldPageTest {
    @Test
    fun aStoredPageComesBackWhole() {
        val held =
            HeldPage(
                askedFor = TODAY,
                writtenFor = TODAY,
                tasks =
                    listOf(
                        sampleJournalTask("cover").copy(actionName = "How to cover"),
                        sampleJournalTask("water").copy(plantingId = null, headline = "Say \"done\""),
                    ),
            )
        assertEquals(held, heldPageIn(heldPageText(held)))
        assertEquals(HeldPage(), heldPageIn(heldPageText(HeldPage())))
    }

    @Test
    fun aPhoneWithNoStoredPageHoldsNoTasks() {
        assertEquals(HeldPage(), heldPageIn(null))
        assertEquals(HeldPage(), heldPageIn("[{\"id\":\"frost-cover\"}]"))
    }

    @Test
    fun anAnswerWaitingOnThePhoneHidesItsTask() {
        val waiting = OfflineMark("cover", "2026-12-29T09:00:00Z", ANSWER_DONE, TODAY, note = null, photoPath = null, synced = false)
        val read = TodayRead(TODAY, weather = null, tasks = listOf(sampleJournalTask("cover"), sampleJournalTask("water")))
        assertEquals(listOf("water"), heldPageFrom(read, TODAY, listOf(waiting)).tasks.map { it.id })
    }

    @Test
    fun theAccountsDayWinsOverThePhones() {
        val read = TodayRead("2026-12-28", weather = null, tasks = listOf(sampleJournalTask("frost")))
        val held = heldPageFrom(read, TODAY, marks = emptyList())
        assertEquals("2026-12-28", held.writtenFor)
        assertEquals(emptyList(), tasksOn(TODAY, held))
    }

    @Test
    fun notEnoughTimePutsTheJobOffAndAnyOtherReasonTurnsItDown() {
        assertEquals(ANSWER_NOT_TODAY, notDoneOutcome("Not enough time", "Not enough time"))
        assertEquals(ANSWER_DECLINED, notDoneOutcome("I cannot do this", "Not enough time"))
        assertEquals(ANSWER_DECLINED, notDoneOutcome("The hose broke", "Not enough time"))
    }
}
