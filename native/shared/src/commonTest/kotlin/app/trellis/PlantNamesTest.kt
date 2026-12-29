package app.trellis

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull

class PlantNamesTest {
    private val catalogue = listOf(CataloguePlant("kale", "Kale", adviceWithheld = false, placeNeeds = null))

    @Test
    fun aNameFromAnEarlierBuildFindsItsPlant() {
        assertEquals("bean", cataloguePlantId("Beans", catalogue))
        assertEquals("aubergine", cataloguePlantId("Eggplant", catalogue))
        assertEquals("kale", cataloguePlantId("kale", catalogue))
    }

    @Test
    fun aNameThatCouldBeTwoPlantsIsNotGuessed() {
        assertNull(cataloguePlantId("Sukuma wiki", catalogue))
    }
}
