package app.trellis.android

import app.trellis.ANSWER_DECLINED
import app.trellis.ANSWER_DONE
import app.trellis.AnsweredDay
import app.trellis.AnsweredTask
import app.trellis.DraftContainer
import app.trellis.EXPOSURE_OUTDOOR
import app.trellis.SetupDraft
import app.trellis.android.garden.CachedDiaryDay
import app.trellis.android.garden.MATERIAL_CLAY
import app.trellis.android.garden.PLACE_RAISED
import app.trellis.android.garden.PhoneBook
import app.trellis.android.garden.SHAPE_ROUND
import app.trellis.android.garden.TimeChoice
import app.trellis.android.garden.withAnsweredDays
import app.trellis.android.garden.withGarden
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

class AccountBookTest {
    @Test
    fun aGardenFromTheAccountReadsLikeOneMadeHere() {
        val book = PhoneBook().withGarden(listOf(accountDraft()))
        assertTrue(book.gardenSaved)
        assertEquals("Front yard", book.setup.outdoorsPlace)
        assertEquals(SHAPE_ROUND, book.setup.container?.shape)
        assertEquals(MATERIAL_CLAY, book.setup.container?.material)
        assertEquals(PLACE_RAISED, book.setup.container?.place)
        assertEquals(TimeChoice.HoursADay, book.timeChoice)
    }

    @Test
    fun onceAWeekStaysChosenWhenTheAccountAgrees() {
        val held = accountDraft().copy(timeUnit = "minute", timePeriod = "week")
        val book = PhoneBook(setup = held, gardenSaved = true, timeChoice = TimeChoice.OnceAWeek)
        assertEquals(TimeChoice.OnceAWeek, book.withGarden(listOf(held)).timeChoice)
    }

    @Test
    fun noGardenOnTheAccountStartsSetupAgain() {
        val book = PhoneBook(setup = accountDraft(), gardenSaved = true).withGarden(emptyList())
        assertFalse(book.gardenSaved)
        assertEquals(SetupDraft(), book.setup)
    }

    @Test
    fun aPastDayOnThisPhoneIsNotReplaced() {
        val held = CachedDiaryDay("2026-12-27", weather = null, written = listOf("Water the mint"), answers = listOf("Not done."))
        val book =
            PhoneBook(diary = listOf(held)).withAnsweredDays(
                listOf(answeredDay("2026-12-28", ANSWER_DECLINED, "Not enough time"), answeredDay("2026-12-27", ANSWER_DONE, null)),
            )
        assertEquals(listOf("2026-12-28", "2026-12-27"), book.diary.map { it.day })
        assertEquals(listOf("Not enough time"), book.diary.first().answers)
        assertEquals(held, book.diary.last())
    }

    private fun answeredDay(
        day: String,
        outcome: String,
        reason: String?,
    ): AnsweredDay =
        AnsweredDay(day, weather = null, answers = listOf(AnsweredTask("task", "Water the mint", outcome, reason)), notes = emptyList())

    private fun accountDraft(): SetupDraft =
        SetupDraft(
            exposure = EXPOSURE_OUTDOOR,
            outdoorsPlace = "front_yard",
            container =
                DraftContainer(
                    name = null,
                    shape = "round",
                    material = "clay",
                    place = "raised_bed",
                    width = null,
                    widthUnit = null,
                    height = null,
                    heightUnit = null,
                ),
            timeAmount = 2,
            timeUnit = "hour",
            timePeriod = "day",
        )
}
