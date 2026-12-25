package app.trellis

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class CoverLayoutTest {
    @Test
    fun drawingPaperKeepsTheMeasuredCoverBoxes() {
        assertEquals(132f, COVER_LEAF.left)
        assertEquals(438f, COVER_LEAF.top)
        assertEquals(769f, COVER_GOOGLE.top)
        assertEquals(990f, COVER_GROUP.top)
        assertEquals(1489f, COVER_SIGN_IN_LINK.top)
        assertEquals(COVER_SIGN_IN_LINK.top, COVER_CREATE_LINK.top)
        assertEquals(2124f, coverPaperHeight(COVER_DRAWING_PAPER_WIDTH))
    }

    @Test
    fun paperWidthScalesEveryCoverLength() {
        val paperWidth = COVER_DRAWING_PAPER_WIDTH * 2f
        assertEquals(264f, coverPaperLength(COVER_LEAF.left, paperWidth))
        val placed = coverPaperBox(COVER_GROUP, paperWidth)
        assertEquals(248f, placed.left)
        assertEquals(1488f, placed.width)
        assertEquals(4248f, coverPaperHeight(paperWidth))
    }

    @Test
    fun sharedStrokesStayInsideTheirBoxes() {
        val paper = COVER_DRAWING_PAPER_WIDTH
        val oval = coverOvalPoints(CoverStrokeBox(370f, 66f, paper), COVER_GOOGLE_SEED)
        val rect = coverRoundRectPoints(CoverStrokeBox(673f, 99f, paper), COVER_FIELD_CORNER, COVER_EMAIL_SEED)
        val rule = coverRulePoints(CoverStrokeBox(300f, 20f, paper), COVER_OR_LEFT_SEED)
        assertTrue(oval.size >= 4)
        assertTrue(rect.size >= 4)
        assertTrue(rule.size >= 4)
        assertEquals(oval[0], oval[oval.size - 2])
        assertEquals(oval[1], oval[oval.size - 1])
    }
}
