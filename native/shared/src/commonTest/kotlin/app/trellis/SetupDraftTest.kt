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

class GardenMintPayloadTest {
    @Test
    fun unansweredMintFactsStayNull() {
        val payload = gardenMintPayload(mintDraft(), JsonValue.Obj(emptyMap()), "2026-12-26")
        val fields = parseJson(payload!!)!!.asObject()!!
        val space = fields.objectField("space")!!
        assertEquals(JsonValue.Null, space["shade_level"])
        assertEquals(JsonValue.Null, space["grow_light"])
        val container = fields.arrayField("containers")!!.single().asObject()!!
        assertEquals(JsonValue.Null, container["material"])
        val planting = fields.arrayField("plantings")!!.single().asObject()!!
        assertEquals(jsonStringValue("direct_sow"), planting["propagation_method"])
    }

    @Test
    fun greenhouseFittingsStayUnanswered() {
        val draft =
            mintDraft().copy(
                exposure = EXPOSURE_GREENHOUSE,
                greenhouseKind = "Glass house",
                startMethod = null,
            )
        val payload = gardenMintPayload(draft, JsonValue.Obj(emptyMap()), "2026-12-26")
        val greenhouse = parseJson(payload!!)!!.asObject()!!.objectField("greenhouse")!!
        assertEquals(JsonValue.Null, greenhouse["heating"])
        assertEquals(JsonValue.Null, greenhouse["ventilation"])
        assertEquals(JsonValue.Null, greenhouse["shading"])
        assertEquals(JsonValue.Null, greenhouse["thermometer"])
        val planting =
            parseJson(payload)!!
                .asObject()!!
                .arrayField("plantings")!!
                .single()
                .asObject()!!
        assertEquals(JsonValue.Null, planting["propagation_method"])
    }

    @Test
    fun phoneLabelsStoreTheSameMintFacts() {
        val draft =
            mintDraft().copy(
                outdoorsPlace = "frontYard",
                container =
                    mintDraft().container!!.copy(
                        material = "plastic",
                        place = "raisedBed",
                    ),
            )
        val payload = gardenMintPayload(draft, JsonValue.Obj(emptyMap()), "2026-12-26")
        val fields = parseJson(payload!!)!!.asObject()!!
        assertEquals(jsonStringValue("front_yard"), fields.objectField("space")!!["placement"])
        val container = fields.arrayField("containers")!!.single().asObject()!!
        assertEquals(jsonStringValue("raised_bed"), container["type"])
        assertEquals(jsonStringValue("plastic"), container["material"])
    }

    private fun mintDraft(): SetupDraft =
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
            alreadyGrowing = false,
            exposure = EXPOSURE_OUTDOOR,
            outdoorsPlace = "Backyard",
            plants = listOf(DraftPlant("basil", "Basil")),
            startMethod = START_SEEDS,
            container =
                DraftContainer(
                    name = "Clay pot",
                    shape = "Round",
                    material = "Cement",
                    place = "Raised bed",
                    width = null,
                    widthUnit = null,
                    height = null,
                    heightUnit = null,
                ),
            spacesSeen = true,
            timeAmount = 15,
            timeUnit = "minute",
            timePeriod = "day",
            reviewAccepted = true,
        )
}
