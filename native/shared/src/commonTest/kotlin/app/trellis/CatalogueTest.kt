package app.trellis

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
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
    fun searchMatchesACatalogueNameOrId() {
        val plants = catalogueFrom(CATALOGUE_BODY)!!.plants
        assertEquals(listOf("Basil"), matchingCatalogueNames(plants, "bas"))
        assertEquals(listOf("Lettuce"), matchingCatalogueNames(plants, "lett"))
        assertTrue(matchingCatalogueNames(plants, "").isEmpty())
        assertTrue(matchingCatalogueNames(plants, "Sukuma wiki").isEmpty())
    }

    @Test
    fun aMissingPlaceSpaceOrClimateRecommendsNothing() {
        val plants = catalogueFrom(CATALOGUE_BODY)!!.plants
        assertTrue(recommendedCatalogueNames(plants, EXPOSURE_OUTDOOR, PORTLAND, null).isEmpty())
        assertTrue(recommendedCatalogueNames(plants, EXPOSURE_OUTDOOR, null, PORTLAND_CLIMATE).isEmpty())
        assertTrue(recommendedCatalogueNames(plants, null, PORTLAND, PORTLAND_CLIMATE).isEmpty())
    }

    @Test
    fun portlandOutdoorsKeepsFrostTimedPlantsAndDropsFrostTenderOnes() {
        val plants = catalogueFrom(PLACE_BODY)!!.plants
        val names = recommendedCatalogueNames(plants, EXPOSURE_OUTDOOR, PORTLAND, PORTLAND_CLIMATE)
        assertTrue(names.contains("Tomato"))
        assertTrue(names.contains("Kale"))
        assertFalse(names.contains("Banana"))
        assertFalse(names.contains("Avocado"))
        assertFalse(names.contains("Coconut"))
        assertFalse(names.contains("Carrot"))
    }

    @Test
    fun portlandIndoorsKeepsOnlyRecordedIndoorPlants() {
        val plants = catalogueFrom(PLACE_BODY)!!.plants
        val names = recommendedCatalogueNames(plants, EXPOSURE_INDOOR, PORTLAND, PORTLAND_CLIMATE)
        assertEquals(listOf("Basil", "Avocado"), names)
        assertFalse(names.contains("Banana"))
        assertFalse(names.contains("Coconut"))
    }

    @Test
    fun minneapolisOutdoorsDropsTheSameFrostTenderPlants() {
        val plants = catalogueFrom(PLACE_BODY)!!.plants
        val names = recommendedCatalogueNames(plants, EXPOSURE_OUTDOOR, MINNEAPOLIS, MINNEAPOLIS_CLIMATE)
        assertTrue(names.contains("Kale"))
        assertFalse(names.contains("Banana"))
        assertFalse(names.contains("Coconut"))
    }

    @Test
    fun sevilleOutdoorsDropsCoconutAndAvocadoWhereFrostStillComes() {
        val plants = catalogueFrom(PLACE_BODY)!!.plants
        val names = recommendedCatalogueNames(plants, EXPOSURE_OUTDOOR, SEVILLE, SEVILLE_CLIMATE)
        assertFalse(names.contains("Avocado"))
        assertFalse(names.contains("Coconut"))
        assertTrue(names.contains("Tomato"))
    }

    @Test
    fun singaporeOutdoorsKeepsCoconutWhenTheSeasonIsFrostFree() {
        val plants = catalogueFrom(PLACE_BODY)!!.plants
        val names = recommendedCatalogueNames(plants, EXPOSURE_OUTDOOR, SINGAPORE, SINGAPORE_CLIMATE)
        assertTrue(names.contains("Coconut"))
        assertTrue(names.contains("Avocado"))
        assertTrue(names.contains("Tomato"))
    }

    @Test
    fun aShorterClimateSeasonDropsAPlantWhoseRecordedSeasonIsLonger() {
        val plants = catalogueFrom(LONG_SEASON_BODY)!!.plants
        assertEquals(
            listOf("Tomato"),
            recommendedCatalogueNames(plants, EXPOSURE_OUTDOOR, SEOUL, SEOUL_CLIMATE),
        )
        assertEquals(
            emptyList(),
            recommendedCatalogueNames(
                plants,
                EXPOSURE_OUTDOOR,
                SEOUL,
                SEOUL_CLIMATE.copy(growingSeasonDays = 90),
            ),
        )
    }
}

private val PORTLAND =
    GardenPlace(
        label = "Portland, Oregon",
        latitude = 45.52,
        longitude = -122.68,
        timezone = "America/Los_Angeles",
        country = "US",
        admin1 = "Oregon",
        source = LOCATION_SOURCE_MANUAL,
    )

private val MINNEAPOLIS =
    GardenPlace(
        label = "Minneapolis",
        latitude = 44.98,
        longitude = -93.26,
        timezone = "America/Chicago",
        country = "US",
        admin1 = "Minnesota",
        source = LOCATION_SOURCE_MANUAL,
    )

private val SEVILLE =
    GardenPlace(
        label = "Seville",
        latitude = 37.39,
        longitude = -5.98,
        timezone = "Europe/Madrid",
        country = "ES",
        admin1 = "Andalusia",
        source = LOCATION_SOURCE_MANUAL,
    )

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

private val SINGAPORE =
    GardenPlace(
        label = "Singapore",
        latitude = 1.35,
        longitude = 103.82,
        timezone = "Asia/Singapore",
        country = "SG",
        admin1 = "Singapore",
        source = LOCATION_SOURCE_MANUAL,
    )

private val PORTLAND_CLIMATE =
    ClimateReading(growingSeasonDays = 220, meanAnnualExtremeMinC = -8.0, hardinessZone = "8b")

private val MINNEAPOLIS_CLIMATE =
    ClimateReading(growingSeasonDays = 176, meanAnnualExtremeMinC = -28.8, hardinessZone = "5a")

private val SEVILLE_CLIMATE =
    ClimateReading(growingSeasonDays = 325, meanAnnualExtremeMinC = 0.9, hardinessZone = "10a")

private val SEOUL_CLIMATE =
    ClimateReading(growingSeasonDays = 210, meanAnnualExtremeMinC = -15.7, hardinessZone = "7a")

private val SINGAPORE_CLIMATE =
    ClimateReading(growingSeasonDays = 364, meanAnnualExtremeMinC = 23.0, hardinessZone = "13b")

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
            "season_length_days": null,
            "frost": "transplant after the danger of frost has passed",
            "heat": null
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
            "season_length_days": null,
            "frost": "use row covers or low tunnels to protect seedlings and plants from freezing temperatures",
            "heat": null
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

private const val PLACE_BODY =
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
            "season_length_days": null,
            "frost": "transplant after the danger of frost has passed",
            "heat": null
          }
        },
        {
          "id": "tomato",
          "name": "Tomato",
          "advice_withheld": false,
          "place_needs": {
            "grows_in_container": true,
            "grows_in_ground": true,
            "grows_indoors": null,
            "season_length_days": null,
            "frost": "transplant outdoors after all danger of frost has passed",
            "heat": "heat-loving"
          }
        },
        {
          "id": "kale",
          "name": "Kale",
          "advice_withheld": false,
          "place_needs": {
            "grows_in_container": null,
            "grows_in_ground": true,
            "grows_indoors": null,
            "season_length_days": null,
            "frost": "cold tolerant; continues to grow well beyond the first fall frosts",
            "heat": null
          }
        },
        {
          "id": "banana",
          "name": "Banana",
          "advice_withheld": false,
          "place_needs": {
            "grows_in_container": null,
            "grows_in_ground": true,
            "grows_indoors": null,
            "season_length_days": null,
            "frost": "susceptibility to frost keeps the banana from spreading beyond the tropics and the warm subtropics",
            "heat": null
          }
        },
        {
          "id": "avocado",
          "name": "Avocado",
          "advice_withheld": false,
          "place_needs": {
            "grows_in_container": true,
            "grows_in_ground": true,
            "grows_indoors": true,
            "season_length_days": null,
            "frost": "will not tolerate frost",
            "heat": null
          }
        },
        {
          "id": "coconut",
          "name": "Coconut",
          "advice_withheld": false,
          "place_needs": {
            "grows_in_container": true,
            "grows_in_ground": true,
            "grows_indoors": null,
            "season_length_days": null,
            "frost": "not suitable for freezing temperatures",
            "heat": null
          }
        },
        {
          "id": "carrot",
          "name": "Carrot",
          "advice_withheld": false,
          "place_needs": {
            "grows_in_container": null,
            "grows_in_ground": true,
            "grows_indoors": null,
            "season_length_days": null,
            "frost": null,
            "heat": null
          }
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
            "season_length_days": 120,
            "frost": "transplant outdoors after all danger of frost has passed",
            "heat": null
          }
        }
      ]
    }
    """
