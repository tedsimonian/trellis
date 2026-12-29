package app.trellis

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull

class TaskNoticeTest {
    @Test
    fun aNoticeNamesTheFirstPendingTaskAlreadyOnThePhone() {
        val pending =
            listOf(
                sampleJournalTask("cover").copy(headline = "Cover the tomatoes tonight"),
                sampleJournalTask("water").copy(headline = "Water the beans"),
            )
        assertEquals("Cover the tomatoes tonight", pendingTaskNoticeHeadline(pending))
    }

    @Test
    fun answeredTasksStayOffTheNotice() {
        val pending =
            listOf(
                sampleJournalTask("cover").copy(status = TASK_STATUS_COMPLETED, headline = "Cover the tomatoes tonight"),
            )
        assertNull(pendingTaskNoticeHeadline(pending))
        assertNull(pendingTaskNoticeHeadline(emptyList()))
    }
}
