package app.trellis

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class TodayPlanTest {
    @Test
    fun samplePlanKeepsTheDailyPromiseAndAFrostTask() {
        val plan = sampleTodayPlan()
        assertEquals("Today", plan.greeting)
        assertTrue(plan.placeLine.contains("what to do in your garden today"))
        assertEquals("frost-cover", plan.tasks.first().id)
        assertEquals(TaskTone.Cold, plan.tasks.first().tone)
    }
}
