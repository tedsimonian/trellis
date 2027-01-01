package app.trellis.android

import app.trellis.ANSWER_DECLINED
import app.trellis.ANSWER_DONE
import app.trellis.AnsweredDay
import app.trellis.AnsweredTask
import app.trellis.DraftContainer
import app.trellis.DraftPlant
import app.trellis.EXPOSURE_OUTDOOR
import app.trellis.START_SEEDS
import app.trellis.SetupDraft
import app.trellis.TIME_A_WEEK
import app.trellis.TIME_MINUTE
import app.trellis.TIME_ONCE_A_WEEK
import app.trellis.android.garden.CachedDiaryDay
import app.trellis.android.garden.LINE_DONE
import app.trellis.android.garden.LINE_NOT_DONE
import app.trellis.android.garden.MATERIAL_CLAY
import app.trellis.android.garden.PLACE_RAISED
import app.trellis.android.garden.PhoneBook
import app.trellis.android.garden.SHAPE_ROUND
import app.trellis.android.garden.TimeChoice
import app.trellis.android.garden.entryFromLines
import app.trellis.android.garden.holdsSomething
import app.trellis.android.garden.withAnsweredDays
import app.trellis.android.garden.withGarden
import app.trellis.android.garden.withPlantReplaced
import app.trellis.android.garden.withTimeAsChosen
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

private const val NOTE = "Rained all day"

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
    fun onceAWeekComesBackAsOnceAWeek() {
        val draft = accountDraft().copy(timeUnit = TIME_MINUTE, timePeriod = TIME_ONCE_A_WEEK)
        assertEquals(TimeChoice.OnceAWeek, PhoneBook().withGarden(listOf(draft)).timeChoice)
    }

    @Test
    fun onceAWeekFromAnEarlierBuildIsKept() {
        val stored = accountDraft().copy(timeUnit = TIME_MINUTE, timePeriod = TIME_A_WEEK)
        val book = PhoneBook(setup = stored, timeChoice = TimeChoice.OnceAWeek).withTimeAsChosen()
        assertEquals(TIME_ONCE_A_WEEK, book.setup.timePeriod)
    }

    @Test
    fun aPlantChosenAgainKeepsItsPlace() {
        val greens = DraftPlant("sukuma-wiki", "Sukuma wiki", START_SEEDS, containerIndex = 1)
        val book = PhoneBook(setup = SetupDraft(plants = listOf(DraftPlant("mint", "Mint"), greens)))
        val chosen = book.withPlantReplaced("Sukuma wiki", DraftPlant("kale", "Kale"))
        assertEquals(DraftPlant("kale", "Kale", START_SEEDS, containerIndex = 1), chosen.setup.plants.last())
        assertEquals(
            listOf("Mint"),
            book
                .withPlantReplaced("Sukuma wiki", DraftPlant("mint", "Mint"))
                .setup.plants
                .map { it.name },
        )
    }

    @Test
    fun noGardenOnTheAccountStartsSetupAgain() {
        val book = PhoneBook(setup = accountDraft(), gardenSaved = true).withGarden(emptyList())
        assertFalse(book.gardenSaved)
        assertEquals(SetupDraft(), book.setup)
    }

    @Test
    fun aPastDayOnThisPhoneIsNotReplaced() {
        val held = CachedDiaryDay("2026-12-27", weather = null, entries = listOf(entryFromLines("Water the mint", LINE_NOT_DONE)))
        val book =
            PhoneBook(diary = listOf(held)).withAnsweredDays(
                listOf(answeredDay("2026-12-28", ANSWER_DECLINED, "Not enough time"), answeredDay("2026-12-27", ANSWER_DONE, null)),
            )
        assertEquals(listOf("2026-12-28", "2026-12-27"), book.diary.map { it.day })
        assertEquals(listOf("Not enough time"), book.diary.first().answers)
        assertEquals(
            NOTE,
            book.diary
                .first()
                .entries
                .single()
                .note,
        )
        assertEquals(held, book.diary.last())
    }

    @Test
    fun aDiaryPageFromAnEarlierBuildReadsTheSame() {
        val lines = listOf(LINE_DONE, LINE_NOT_DONE, "Not enough time")
        assertEquals(lines, CachedDiaryDay("2026-12-27", null, lines.map { entryFromLines("Water the mint", it) }).answers)
    }

    @Test
    fun onlyABookWithAGardenerInItIsWorthPuttingAway() {
        assertFalse(PhoneBook().holdsSomething())
        assertTrue(PhoneBook(setup = accountDraft()).holdsSomething())
        assertTrue(PhoneBook(diary = listOf(CachedDiaryDay("2026-12-27", null, emptyList()))).holdsSomething())
    }

    private fun answeredDay(
        day: String,
        outcome: String,
        reason: String?,
    ): AnsweredDay = AnsweredDay(day, weather = null, answers = listOf(AnsweredTask("task", "Water the mint", outcome, reason, NOTE)))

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
