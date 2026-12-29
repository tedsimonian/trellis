package app.trellis

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

class OfflineQueueTest {
    @Test
    fun pendingMarksStayUntilTheySync() {
        val queue = OfflineQueue()
        queue.enqueue(
            OfflineMark(
                taskKey = "task-1",
                occurredAt = "2026-12-22T15:00:00Z",
                answer = ANSWER_DONE,
                answeredOn = "2026-12-22",
                note = null,
                photoPath = null,
                synced = false,
            ),
        )
        assertEquals(1, queue.pending().size)
        queue.markSynced("task-1", "2026-12-22T15:00:00Z")
        assertTrue(queue.pending().isEmpty())
    }
}
