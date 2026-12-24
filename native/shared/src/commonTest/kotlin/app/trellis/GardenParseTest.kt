package app.trellis

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull
import kotlin.test.assertTrue

class GardenParseTest {
    @Test
    fun absentSunHoursStayAbsent() {
        val spaces = gardenSpacesFrom(SPACE_BODY)!!
        assertEquals(1, spaces.size)
        assertNull(spaces.single().sunHoursEstimate)
        assertNull(
            spaces
                .single()
                .containers
                .single()
                .growingMedium,
        )
        assertNull(
            spaces
                .single()
                .containers
                .single()
                .alreadyFilled,
        )
        assertEquals(
            "basil",
            spaces
                .single()
                .plantings
                .single()
                .cropSlug,
        )
    }

    @Test
    fun archivedContainersAreLeftOut() {
        val spaces = gardenSpacesFrom(SPACE_BODY)!!
        assertEquals(listOf("pot-1"), spaces.single().containers.map { it.id })
    }

    @Test
    fun jsonThatIsNotAGardenIsUnreadable() {
        assertNull(gardenSpacesFrom("<html>no</html>"))
        assertTrue(parseJson("""{"ok":true}""") is JsonValue.Obj)
    }
}

private const val SPACE_BODY =
    """
    [{
      "id":"space-1",
      "name":"Backyard",
      "exposure":"outdoor",
      "placement":"backyard",
      "sun_hours_estimate":null,
      "shade_level":"none",
      "grow_light":"none",
      "resting_since":null,
      "locations":{
        "id":"loc-1",
        "label":"Nairobi, Kenya",
        "latitude":-1.29,
        "longitude":36.82,
        "timezone":"Africa/Nairobi",
        "country":"KE",
        "admin1":"Nairobi",
        "source":"manual",
        "climate_cell_key":"-1.29,36.82"
      },
      "containers":[
        {
          "id":"pot-1",
          "kind":"container",
          "type":"pot",
          "material":"clay",
          "label":"Clay pot",
          "depth_cm":null,
          "length_cm":null,
          "width_cm":null,
          "volume_l":null,
          "growing_medium":null,
          "already_filled":null,
          "resting_since":null,
          "quantity":1,
          "archived_at":null
        },
        {
          "id":"pot-old",
          "kind":"container",
          "type":"pot",
          "material":"plastic",
          "label":"Old pot",
          "quantity":1,
          "archived_at":"2026-01-01T00:00:00Z"
        }
      ],
      "plantings":[
        {
          "id":"planting-1",
          "container_id":"pot-1",
          "cultivar":null,
          "quantity":2,
          "source":"seedling",
          "status":"active",
          "current_stage_key":"seedling",
          "stage_entered_at":"2026-12-01T12:00:00Z",
          "crops":{"slug":"basil"}
        }
      ]
    }]
    """
