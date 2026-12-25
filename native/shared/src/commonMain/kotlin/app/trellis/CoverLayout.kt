package app.trellis

const val COVER_DRAWING_WIDTH = 1080f

const val COVER_PAPER_LEFT = 47f

const val COVER_PAPER_TOP = 170f

const val COVER_PAPER_RIGHT = 1032f

const val COVER_PAPER_BOTTOM = 2293f

const val COVER_PAPER_WIDTH = COVER_PAPER_RIGHT - COVER_PAPER_LEFT + 1f

const val COVER_LEAF_LEFT = 179f

const val COVER_LEAF_TOP = 609f

const val COVER_LEAF_RIGHT = 218f

const val COVER_LEAF_BOTTOM = 666f

const val COVER_TITLE_LEFT = 176f

const val COVER_TITLE_TOP = 720f

const val COVER_TITLE_FONT = 92f

const val COVER_TITLE_RISE = 29f

const val COVER_TITLE_SHIFT = 16f

const val COVER_SLOGAN_LEFT = 166f

const val COVER_SLOGAN_TOP = 816f

const val COVER_SLOGAN_FONT = 46f

const val COVER_SLOGAN_RISE = 13f

const val COVER_SLOGAN_SHIFT = 6f

const val COVER_GOOGLE_LEFT = 192f

const val COVER_GOOGLE_TOP = 939f

const val COVER_GOOGLE_RIGHT = 561f

const val COVER_GOOGLE_BOTTOM = 1004f

const val COVER_GOOGLE_FONT = 52f

const val COVER_OR_LEFT = 160f

const val COVER_OR_TOP = 1083f

const val COVER_OR_RIGHT = 924f

const val COVER_OR_BOTTOM = 1100f

const val COVER_OR_FONT = 56f

const val COVER_OR_WORD_HEIGHT = 48f

const val COVER_OR_RISE = 14f

const val COVER_OR_LIFT = 5f

const val COVER_GROUP_LEFT = 171f

const val COVER_GROUP_TOP = 1160f

const val COVER_GROUP_RIGHT = 914f

const val COVER_GROUP_BOTTOM = 1608f

const val COVER_EMAIL_LEFT = 206f

const val COVER_EMAIL_TOP = 1201f

const val COVER_EMAIL_RIGHT = 877f

const val COVER_EMAIL_BOTTOM = 1303f

const val COVER_PASSWORD_TOP = 1353f

const val COVER_PASSWORD_BOTTOM = 1455f

const val COVER_FIELD_FONT = 50f

const val COVER_FIELD_INSET = 16f

const val COVER_ACTION_LEFT = 211f

const val COVER_ACTION_TOP = 1505f

const val COVER_ACTION_BOTTOM = 1566f

const val COVER_ACTION_FONT = 56f

const val COVER_ACTION_PAD_X = 6f

const val COVER_SIGN_RIGHT = 392f

const val COVER_CREATE_RIGHT = 590f

const val COVER_LINK_LEFT = 162f

const val COVER_LINK_TOP = 1659f

const val COVER_LINK_FONT = 34f

const val COVER_LINK_RISE = 9f

const val COVER_LINK_DROP = 2f

const val COVER_UNDERLINE_TOP = 1695f

const val COVER_UNDERLINE_BOTTOM = 1701f

const val COVER_FAIL_TOP = 1720f

const val COVER_STROKE = 3f

const val COVER_BOX_WOBBLE = 2.8f

const val COVER_RULE_WOBBLE = 5.2f

const val COVER_UNDERLINE_WOBBLE = 1.4f

const val COVER_FIELD_RADIUS = 10f

const val COVER_GROUP_RADIUS = 24f

const val COVER_GOOGLE_SEED = 1.4f

const val COVER_ACTION_SEED = 1.7f

const val COVER_EMAIL_SEED = 2.4f

const val COVER_PASSWORD_SEED = 3.6f

const val COVER_GROUP_SEED = 4.2f

const val COVER_OR_LEFT_SEED = 0.8f

const val COVER_OR_RIGHT_SEED = 2.6f

const val COVER_UNDERLINE_SEED = 3.1f

const val COVER_CODE_TOP = 1201f

/**
 * Scales a drawing pixel by the paper width on this phone.
 *
 * @param paperWidthPx - the drawn paper width, in device pixels
 * @returns the same length on this paper
 */
fun coverScale(paperWidthPx: Float): Float = paperWidthPx / COVER_PAPER_WIDTH

/**
 * Places a drawing x on the paper, measured from the paper's left edge.
 *
 * @param drawingX - an x in the 1080-wide drawing
 * @param scale - [coverScale] for this paper
 * @returns the x from the paper's left edge, in device pixels
 */
fun coverPaperX(
    drawingX: Float,
    scale: Float,
): Float = (drawingX - COVER_PAPER_LEFT) * scale

/**
 * Places a drawing y on the paper, measured from the paper's top edge.
 *
 * @param drawingY - a y in the 2400-tall drawing
 * @param scale - [coverScale] for this paper
 * @returns the y from the paper's top edge, in device pixels
 */
fun coverPaperY(
    drawingY: Float,
    scale: Float,
): Float = (drawingY - COVER_PAPER_TOP) * scale
