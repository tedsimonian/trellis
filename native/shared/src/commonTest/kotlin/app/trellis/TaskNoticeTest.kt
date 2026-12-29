package app.trellis

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull

private const val TODAY = "2026-12-22"

class TaskNoticeTest {
    @Test
    fun aNoticeNamesTheFirstTaskWaitingToday() {
        val headlines = listOf("Cover the tomatoes tonight", "Water the beans")
        val held = HeldPage(TODAY, TODAY, headlines.map { sampleJournalTask(it).copy(headline = it) })
        assertEquals("Cover the tomatoes tonight", pendingTaskNoticeHeadline(TODAY, held))
    }

    @Test
    fun anAnsweredTaskOrAnotherDaysTaskStaysOffTheNotice() {
        val answered = HeldPage(TODAY, TODAY, listOf(sampleJournalTask("cover").copy(status = TASK_STATUS_COMPLETED)))
        assertNull(pendingTaskNoticeHeadline(TODAY, answered))
        assertNull(pendingTaskNoticeHeadline(TODAY, pageWrittenFor("2026-12-21", "frost")))
        assertNull(pendingTaskNoticeHeadline(TODAY, HeldPage()))
    }
}
