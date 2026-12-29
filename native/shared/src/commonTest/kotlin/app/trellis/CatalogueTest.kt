package app.trellis

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull
import kotlin.test.assertTrue

class CatalogueTest {
    @Test
    fun unpublishedCatalogueStillYieldsNamesAndPlaceNeeds() {
        val reading = catalogueFrom(CATALOGUE_BODY)!!
        assertEquals("unpublished", reading.catalogueVersion)
        assertEquals(listOf("Basil", "Lettuce", "Banana"), reading.plants.map { it.name })
        assertEquals(true, reading.plants[0].placeNeeds?.growsIndoors)
        assertNull(reading.plants[2].placeNeeds)
    }

    @Test
    fun aBodyThatIsNotTheCatalogueAnswersNull() {
        assertNull(catalogueFrom("<html>nope</html>"))
        assertNull(catalogueFrom("""{"plants":[]}"""))
    }

    @Test
    fun aSavedCatalogueCopyReadsBackTheSameNames() {
        val reading = catalogueFrom(CATALOGUE_BODY)!!
        val again = catalogueFrom(catalogueJson(reading))!!
        assertEquals(reading.catalogueVersion, again.catalogueVersion)
        assertEquals(reading.plants.map { it.name }, again.plants.map { it.name })
        assertEquals(reading.plants[0].placeNeeds, again.plants[0].placeNeeds)
    }

    @Test
    fun searchMatchesACatalogueNameOrId() {
        val plants = catalogueFrom(CATALOGUE_BODY)!!.plants
        assertEquals(listOf("Basil"), matchingCatalogueNames(plants, "bas"))
        assertEquals(listOf("Lettuce"), matchingCatalogueNames(plants, "lett"))
        assertTrue(matchingCatalogueNames(plants, "").isEmpty())
        assertTrue(matchingCatalogueNames(plants, "Sukuma wiki").isEmpty())
    }

    @Test
    fun indoorRecommendationsKeepOnlyRecordedIndoorPlants() {
        val plants = catalogueFrom(CATALOGUE_BODY)!!.plants
        assertEquals(
            listOf("Basil"),
            recommendedCatalogueNames(plants, EXPOSURE_INDOOR, SEOUL, growingSeasonDays = null),
        )
    }

    @Test
    fun outdoorRecommendationsUseRecordedGroundOrContainerNeeds() {
        val plants = catalogueFrom(CATALOGUE_BODY)!!.plants
        assertEquals(
            listOf("Basil", "Lettuce"),
            recommendedCatalogueNames(plants, EXPOSURE_OUTDOOR, SEOUL, growingSeasonDays = null),
        )
    }

    @Test
    fun aMissingPlaceOrSpaceRecommendsNothing() {
        val plants = catalogueFrom(CATALOGUE_BODY)!!.plants
        assertTrue(recommendedCatalogueNames(plants, EXPOSURE_OUTDOOR, null, null).isEmpty())
        assertTrue(recommendedCatalogueNames(plants, null, SEOUL, null).isEmpty())
    }

    @Test
    fun aShorterClimateSeasonDropsAPlantWhoseRecordedSeasonIsLonger() {
        val plants = catalogueFrom(LONG_SEASON_BODY)!!.plants
        assertEquals(
            listOf("Tomato"),
            recommendedCatalogueNames(plants, EXPOSURE_OUTDOOR, SEOUL, growingSeasonDays = 200),
        )
        assertEquals(
            emptyList(),
            recommendedCatalogueNames(plants, EXPOSURE_OUTDOOR, SEOUL, growingSeasonDays = 90),
        )
    }
}

private val SEOUL =
    GardenPlace(
        label = "Seoul",
        latitude = 37.57,
        longitude = 126.98,
        timezone = "Asia/Seoul",
        country = "KR",
        admin1 = "Seoul",
        source = LOCATION_SOURCE_MANUAL,
    )

private const val CATALOGUE_BODY =
    """
    {
      "catalogue_version": "unpublished",
      "plants": [
        {
          "id": "basil",
          "name": "Basil",
          "advice_withheld": false,
          "place_needs": {
            "grows_in_container": true,
            "grows_in_ground": true,
            "grows_indoors": true,
            "season_length_days": null
          }
        },
        {
          "id": "lettuce",
          "name": "Lettuce",
          "advice_withheld": false,
          "place_needs": {
            "grows_in_container": null,
            "grows_in_ground": true,
            "grows_indoors": null,
            "season_length_days": null
          }
        },
        {
          "id": "banana",
          "name": "Banana",
          "advice_withheld": true,
          "place_needs": null
        }
      ]
    }
    """

private const val LONG_SEASON_BODY =
    """
    {
      "catalogue_version": "unpublished",
      "plants": [
        {
          "id": "tomato",
          "name": "Tomato",
          "advice_withheld": false,
          "place_needs": {
            "grows_in_container": true,
            "grows_in_ground": true,
            "grows_indoors": null,
            "season_length_days": 120
          }
        }
      ]
    }
    """
