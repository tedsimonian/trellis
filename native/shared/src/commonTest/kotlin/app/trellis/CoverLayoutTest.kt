package app.trellis

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class CoverLayoutTest {
    @Test
    fun paperScaleKeepsTheLeafOnTheDrawing() {
        val scale = coverScale(COVER_PAPER_WIDTH)
        assertEquals(1f, scale)
        assertEquals(132f, coverPaperX(COVER_LEAF_LEFT, scale))
        assertEquals(439f, coverPaperY(COVER_LEAF_TOP, scale))
        val half = coverScale(COVER_PAPER_WIDTH / 2f)
        assertEquals(66f, coverPaperX(COVER_LEAF_LEFT, half))
        assertEquals(219.5f, coverPaperY(COVER_LEAF_TOP, half))
    }

    @Test
    fun sharedStrokesStayInsideTheirFrames() {
        val frame =
            CoverStrokeFrame(
                width = 200f,
                height = 60f,
                seed = COVER_GOOGLE_SEED,
                amplitude = COVER_BOX_WOBBLE,
                stroke = COVER_STROKE,
            )
        val oval = coverOvalPoints(frame)
        assertEquals(73, oval.size)
        assertTrue(oval.all { point -> point.x in -4f..204f && point.y in -4f..64f })
        val box = coverRoundRectPoints(frame, COVER_FIELD_RADIUS)
        assertEquals(97, box.size)
        val rule = coverRulePoints(frame.copy(height = 18f, amplitude = COVER_RULE_WOBBLE))
        assertEquals(29, rule.size)
        assertEquals(0f, rule.first().x)
        assertEquals(200f, rule.last().x)
    }
}
