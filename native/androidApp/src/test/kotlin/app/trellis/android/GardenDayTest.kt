package app.trellis.android

import app.trellis.android.garden.gardenDayIso
import java.time.Instant
import kotlin.test.Test
import kotlin.test.assertEquals

class GardenDayTest {
    @Test
    fun gardenDayFollowsTheGardenTimezone() {
        val justAfterUtcMidnight = Instant.parse("2026-12-26T02:00:00Z")
        assertEquals("2026-12-25", gardenDayIso("America/Los_Angeles", justAfterUtcMidnight))
        assertEquals("2026-12-26", gardenDayIso("Asia/Seoul", justAfterUtcMidnight))
    }
}
