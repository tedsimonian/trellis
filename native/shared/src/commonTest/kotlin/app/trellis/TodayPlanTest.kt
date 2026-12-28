package app.trellis

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class TodayPlanTest {
    @Test
    fun todaysCoachingHoldsNoSampleTasks() {
        assertTrue(todaysCoaching().isEmpty())
    }

    @Test
    fun sampleFrostAndWateringTasksLeaveThePage() {
        val kept =
            withoutSampleCoaching(
                listOf(
                    sampleJournalTask(SAMPLE_FROST_TASK_ID),
                    sampleJournalTask("cover"),
                    sampleJournalTask(SAMPLE_WATER_TASK_ID),
                ),
            )
        assertEquals(listOf("cover"), kept.map { it.id })
    }
}
