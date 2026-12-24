package app.trellis

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNull

class FlagReadingTest {
    @Test
    fun aMissingFlagStaysOff() {
        val reading = flagReadingFrom("""{"flags":{}}""")
        assertFalse(reading!!.isOn("journal-copy"))
        assertNull(reading.variant("journal-copy"))
    }

    @Test
    fun aVariantIsOnAndNamesTheArm() {
        val reading = flagReadingFrom("""{"flags":{"journal-copy":{"on":true,"variant":"test"}}}""")
        assertEquals(true, reading!!.isOn("journal-copy"))
        assertEquals("test", reading.variant("journal-copy"))
    }

    @Test
    fun aBodyThatIsNotAFlagMapAnswersNull() {
        assertNull(flagReadingFrom("""{"ok":true}"""))
    }
}
