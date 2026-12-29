package app.trellis

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNull
import kotlin.test.assertTrue

class SetupDraftTest {
    @Test
    fun timeStaysUnansweredUntilChosen() {
        val draft = answeredExceptTime()
        assertEquals(Destination.SetupTime, draft.resumeDestination())
        assertFalse(draft.readyToSave())
    }

    @Test
    fun aChosenTimeCanReachReview() {
        val draft = answeredExceptTime().copy(timeAmount = 20, timeUnit = "minute", timePeriod = "day")
        assertEquals(Destination.SetupReview, draft.resumeDestination())
        assertFalse(draft.readyToSave())
        assertTrue(draft.copy(reviewAccepted = true).readyToSave())
    }

    @Test
    fun anExistingGardenNeedsADescription() {
        val draft = placed().copy(alreadyGrowing = true)
        assertEquals(Destination.SetupDescribe, draft.resumeDestination())
    }

    @Test
    fun aChosenPlaceContinuesSetup() {
        assertEquals(Destination.SetupStart, destinationAfterLocation(placeChosen = true))
        assertEquals(Destination.SetupLocationTyped, destinationAfterLocation(placeChosen = false))
    }

    @Test
    fun otherStartNeedsTypedWords() {
        assertTrue(startAnswerReady(START_SEEDS, null))
        assertTrue(startAnswerReady(START_YOUNG_PLANTS, null))
        assertFalse(startAnswerReady(START_OTHER, "  "))
        assertTrue(startAnswerReady(START_OTHER, "transplant"))
        assertEquals("transplant", startedAsNoteFor(START_OTHER, "  transplant  "))
        assertEquals(STARTED_AS_NOTE_LIMIT, startedAsNoteFor(START_OTHER, "a".repeat(STARTED_AS_NOTE_LIMIT + 8))?.length)
        assertNull(startedAsNoteFor(START_SEEDS, "transplant"))
    }

    @Test
    fun otherStartWithoutWordsStaysOnTheStartPage() {
        val draft =
            placed().copy(
                alreadyGrowing = false,
                exposure = EXPOSURE_INDOOR,
                plants = listOf(DraftPlant("basil", "Basil")),
                startMethod = START_OTHER,
            )
        assertEquals(Destination.SetupPlantsStart, draft.resumeDestination())
        assertEquals(Destination.SetupContainer, draft.copy(startedAsNote = "cutting").resumeDestination())
    }

    @Test
    fun seedsOrYoungPlantsStayUnansweredUntilChosen() {
        val draft =
            placed().copy(
                alreadyGrowing = false,
                exposure = EXPOSURE_INDOOR,
                plants = listOf(DraftPlant("basil", "Basil")),
            )
        assertEquals(Destination.SetupPlantsStart, draft.resumeDestination())
    }

    @Test
    fun theFreeBookHoldsTenPlantsAndOneSpace() {
        val plants = (1..FREE_PLANT_LIMIT).map { DraftPlant("plant-$it", "Plant $it") }
        val full = placed().copy(plants = plants)
        assertFalse(canAddPlant(listOf(full)))
        assertFalse(canAddSpace(listOf(full)))
        assertTrue(canAddPlant(listOf(placed())))
    }

    private fun placed(): SetupDraft =
        SetupDraft(
            location =
                GardenPlace(
                    label = "Nairobi, Kenya",
                    latitude = -1.29,
                    longitude = 36.82,
                    timezone = "Africa/Nairobi",
                    country = "KE",
                    admin1 = "Nairobi",
                    source = LOCATION_SOURCE_MANUAL,
                ),
        )

    private fun answeredExceptTime(): SetupDraft =
        placed().copy(
            alreadyGrowing = false,
            exposure = EXPOSURE_INDOOR,
            plants = listOf(DraftPlant("basil", "Basil")),
            startMethod = START_SEEDS,
            container =
                DraftContainer(
                    name = null,
                    shape = "Round",
                    material = "Clay",
                    place = "Raised bed",
                    width = null,
                    widthUnit = null,
                    height = null,
                    heightUnit = null,
                ),
            spacesSeen = true,
        )
}

class PlaceMatchTest {
    @Test
    fun aCityMustMatchARealLookupHit() {
        val nairobi = samplePlace("Nairobi, Nairobi", "KE", "Africa/Nairobi")
        val kampala = samplePlace("Kampala, Central", "UG", "Africa/Kampala")
        assertEquals(nairobi, matchingPlaceForCity("Nairobi", listOf(kampala, nairobi)))
        assertNull(matchingPlaceForCity("Nairobi", listOf(kampala)))
        assertNull(matchingPlaceForCity(null, listOf(nairobi)))
        assertNull(matchingPlaceForCity("Location", listOf(nairobi)))
    }

    @Test
    fun aGpsPlaceKeepsTheLookupCountryAndTimezone() {
        val match = samplePlace("Nairobi, Nairobi", "KE", "Africa/Nairobi")
        val gps = gpsPlaceFromMatch(match, -1.3, 36.8)
        assertEquals(LOCATION_SOURCE_GPS, gps?.source)
        assertEquals("KE", gps?.country)
        assertNull(gpsPlaceFromMatch(samplePlace("Nowhere", "ZZ", "UTC"), 0.0, 0.0))
    }

    private fun samplePlace(
        label: String,
        country: String,
        timezone: String,
    ): GardenPlace =
        GardenPlace(
            label = label,
            latitude = 0.0,
            longitude = 0.0,
            timezone = timezone,
            country = country,
            admin1 = null,
            source = LOCATION_SOURCE_MANUAL,
        )
}
