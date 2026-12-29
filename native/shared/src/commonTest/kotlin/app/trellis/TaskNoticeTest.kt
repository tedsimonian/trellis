package app.trellis

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class TaskNoticeTest {
    @Test
    fun aFrostCoverIsRemindedAtFourInTheAfternoon() {
        val pending =
            listOf(
                sampleJournalTask("cover").copy(
                    templateId = "frost.protect.cover",
                    headline = "Cover the tomatoes tonight",
                    weatherDependent = true,
                    windowStart = "",
                    windowEnd = "",
                ),
            )
        val planned = plannedTaskReminders(pending, "2026-12-29", "2026-12-29", emptySet())
        assertEquals(1, planned.size)
        assertEquals("Cover the tomatoes tonight", planned.single().headline)
        assertEquals(FROST_TASK_REMINDER_HOUR, planned.single().hour)
    }

    @Test
    fun wateringIsRemindedAtEightInTheMorning() {
        val pending =
            listOf(
                sampleJournalTask("water").copy(
                    templateId = "water.outdoor.dry_spell",
                    headline = "Water the beans",
                    weatherDependent = false,
                    windowStart = "",
                    windowEnd = "",
                ),
            )
        val planned = plannedTaskReminders(pending, "2026-12-29", "2026-12-29", emptySet())
        assertEquals(DAY_TASK_REMINDER_HOUR, planned.single().hour)
    }

    @Test
    fun answeredTasksStayOffTheReminder() {
        val pending =
            listOf(
                sampleJournalTask("cover").copy(
                    status = TASK_STATUS_COMPLETED,
                    headline = "Cover the tomatoes tonight",
                    templateId = "frost.protect.cover",
                    windowStart = "",
                    windowEnd = "",
                ),
            )
        assertTrue(plannedTaskReminders(pending, "2026-12-29", "2026-12-29", emptySet()).isEmpty())
        assertTrue(plannedTaskReminders(emptyList(), "2026-12-29", "2026-12-29", emptySet()).isEmpty())
    }

    @Test
    fun aCheckInDoesNotRemind() {
        val pending =
            listOf(
                sampleJournalTask("look").copy(
                    templateId = "observe.seedling",
                    headline = "Look at the seedlings",
                    weatherDependent = false,
                    windowStart = "",
                    windowEnd = "",
                ),
            )
        assertTrue(plannedTaskReminders(pending, "2026-12-29", "2026-12-29", emptySet()).isEmpty())
    }

    @Test
    fun aTaskForAnotherDayStaysQuiet() {
        val pending =
            listOf(
                sampleJournalTask("cover").copy(
                    templateId = "frost.protect.cover",
                    headline = "Cover the tomatoes tonight",
                    windowStart = "2026-12-30T00:00:00Z",
                    windowEnd = "2026-12-30T00:00:00Z",
                ),
            )
        assertTrue(plannedTaskReminders(pending, "2026-12-29", "2026-12-29", emptySet()).isEmpty())
    }

    @Test
    fun aTaskAlreadyRemindedTodayStaysQuiet() {
        val pending =
            listOf(
                sampleJournalTask("cover").copy(
                    templateId = "frost.protect.cover",
                    headline = "Cover the tomatoes tonight",
                    windowStart = "",
                    windowEnd = "",
                ),
            )
        val sent = setOf(reminderSentKey("cover", "2026-12-29"))
        assertTrue(plannedTaskReminders(pending, "2026-12-29", "2026-12-29", sent).isEmpty())
    }

    @Test
    fun anOldStoredPageDoesNotRemind() {
        val pending =
            listOf(
                sampleJournalTask("cover").copy(
                    templateId = "frost.protect.cover",
                    headline = "Cover the tomatoes tonight",
                    windowStart = "",
                    windowEnd = "",
                ),
            )
        assertTrue(plannedTaskReminders(pending, "2026-12-29", "2026-12-28", emptySet()).isEmpty())
    }
}
