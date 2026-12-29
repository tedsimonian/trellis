package app.trellis

const val COVER_DRAWING_PAPER_WIDTH = 986f

const val COVER_DRAWING_PAPER_HEIGHT = 2124f

const val COVER_LEAF_LEFT = 132f
const val COVER_LEAF_TOP = 438f
const val COVER_LEAF_WIDTH = 40f
const val COVER_LEAF_HEIGHT = 60f

const val COVER_TITLE_LEFT = 128f
const val COVER_TITLE_TOP = 550f
const val COVER_TITLE_WIDTH = 170f
const val COVER_TITLE_HEIGHT = 61f

const val COVER_SLOGAN_LEFT = 119f
const val COVER_SLOGAN_TOP = 646f
const val COVER_SLOGAN_WIDTH = 498f
const val COVER_SLOGAN_HEIGHT = 40f

const val COVER_GOOGLE_LEFT = 145f
const val COVER_GOOGLE_TOP = 769f
const val COVER_GOOGLE_WIDTH = 370f
const val COVER_GOOGLE_HEIGHT = 66f

const val COVER_DIVIDER_LEFT = 113f
const val COVER_DIVIDER_TOP = 912f
const val COVER_DIVIDER_WIDTH = 765f
const val COVER_DIVIDER_HEIGHT = 20f

const val COVER_GROUP_LEFT = 124f
const val COVER_GROUP_TOP = 990f
const val COVER_GROUP_WIDTH = 744f
const val COVER_GROUP_HEIGHT = 449f

const val COVER_EMAIL_LEFT = 159f
const val COVER_EMAIL_TOP = 1035f
const val COVER_EMAIL_WIDTH = 673f
const val COVER_EMAIL_HEIGHT = 99f

const val COVER_PASSWORD_LEFT = 159f
const val COVER_PASSWORD_TOP = 1183f
const val COVER_PASSWORD_WIDTH = 673f
const val COVER_PASSWORD_HEIGHT = 103f

const val COVER_SIGN_IN_LEFT = 164f
const val COVER_SIGN_IN_TOP = 1335f
const val COVER_SIGN_IN_WIDTH = 182f
const val COVER_SIGN_IN_HEIGHT = 62f

const val COVER_CREATE_LEFT = 176f
const val COVER_CREATE_TOP = 1335f
const val COVER_CREATE_WIDTH = 310f
const val COVER_CREATE_HEIGHT = 62f

const val COVER_SIGN_IN_LINK_LEFT = 115f
const val COVER_SIGN_IN_LINK_TOP = 1489f
const val COVER_SIGN_IN_LINK_WIDTH = 277f
const val COVER_SIGN_IN_LINK_HEIGHT = 27f

const val COVER_CREATE_LINK_LEFT = 114f
const val COVER_CREATE_LINK_TOP = 1489f
const val COVER_CREATE_LINK_WIDTH = 298f
const val COVER_CREATE_LINK_HEIGHT = 27f

const val COVER_SIGN_IN_UNDERLINE_LEFT = 113f
const val COVER_SIGN_IN_UNDERLINE_TOP = 1524f
const val COVER_SIGN_IN_UNDERLINE_WIDTH = 272f
const val COVER_SIGN_IN_UNDERLINE_HEIGHT = 9f

const val COVER_CREATE_UNDERLINE_LEFT = 113f
const val COVER_CREATE_UNDERLINE_TOP = 1524f
const val COVER_CREATE_UNDERLINE_WIDTH = 292f
const val COVER_CREATE_UNDERLINE_HEIGHT = 8f

const val COVER_FORGOT_LEFT = 468f
const val COVER_FORGOT_TOP = 1459f
const val COVER_FORGOT_WIDTH = 400f
const val COVER_FORGOT_HEIGHT = 104f

const val COVER_NOTE_LEFT = 119f
const val COVER_NOTE_TOP = 769f
const val COVER_NOTE_WIDTH = 744f
const val COVER_NOTE_HEIGHT = 1100f
const val COVER_NOTICE_HEIGHT = 150f

const val COVER_GOOGLE_ONLY_DROP = 300f

const val COVER_TITLE_FONT = 96f
const val COVER_SLOGAN_FONT = 46f
const val COVER_BODY_FONT = 44f
const val COVER_LINK_FONT = 36f
const val COVER_OR_FONT = 62f
const val COVER_HEADING_FONT = 60f
const val COVER_NOTE_LINE_HEIGHT = 50f

const val COVER_STROKE = 4.2f
const val COVER_UNDERLINE_STROKE = 3.2f
const val COVER_WOBBLE = 3.2f
const val COVER_FIELD_CORNER = 18f
const val COVER_GROUP_CORNER = 28f
const val COVER_FIELD_INSET = 22f
const val COVER_OR_GAP = 46f
const val COVER_FAILED_GAP = 16f
const val COVER_NOTE_GAP = 40f
const val COVER_LINK_TOUCH = 30f
const val COVER_LINK_UNDERLINE_GAP = 8f

const val COVER_GOOGLE_SEED = 1.4f
const val COVER_EMAIL_SEED = 2.2f
const val COVER_PASSWORD_SEED = 4.6f
const val COVER_ACTION_SEED = 3.8f
const val COVER_GROUP_SEED = 5.3f
const val COVER_OR_LEFT_SEED = 0.8f
const val COVER_OR_RIGHT_SEED = 2.6f
const val COVER_UNDERLINE_SEED = 3.1f

const val COVER_MARK_SIDE = 192f
const val COVER_MARK_LEAF_LEFT = 46f
const val COVER_MARK_LEAF_TOP = 13f
const val COVER_MARK_LEAF_WIDTH = 99f
const val COVER_MARK_LEAF_HEIGHT = 161f

data class CoverBox(
    val left: Float,
    val top: Float,
    val width: Float,
    val height: Float,
)

/**
 * Scales a drawing-paper length by the paper width on this phone.
 *
 * @param drawingPx - a length on the 986-wide drawing paper
 * @param paperWidth - the drawn paper width, in device pixels
 * @returns the same length on this paper
 */
fun coverPaperLength(
    drawingPx: Float,
    paperWidth: Float,
): Float = drawingPx * paperWidth / COVER_DRAWING_PAPER_WIDTH

/**
 * Places a drawing-paper box on this phone's paper.
 */
fun coverPaperBox(
    box: CoverBox,
    paperWidth: Float,
): CoverBox =
    CoverBox(
        left = coverPaperLength(box.left, paperWidth),
        top = coverPaperLength(box.top, paperWidth),
        width = coverPaperLength(box.width, paperWidth),
        height = coverPaperLength(box.height, paperWidth),
    )

/**
 * Gives the drawing-paper height that belongs with this paper width.
 *
 * @param paperWidth - the drawn paper width, in device pixels
 * @returns the paper height that keeps the approved 986 by 2124 page
 */
fun coverPaperHeight(paperWidth: Float): Float = paperWidth * COVER_DRAWING_PAPER_HEIGHT / COVER_DRAWING_PAPER_WIDTH

/**
 * Gives how far the cover moves down the paper. Without its email half the name and the Google
 * button would sit high on the page, so they drop to where the whole cover is centred.
 *
 * @returns a length on the drawing paper
 */
fun coverDrop(offersEmail: Boolean): Float = if (offersEmail) 0f else COVER_GOOGLE_ONLY_DROP

/**
 * Places a message under the lowest mark on the cover.
 *
 * @param above - the box of that mark, on the drawing paper
 */
fun coverNoticeBox(above: CoverBox): CoverBox =
    CoverBox(
        left = COVER_NOTE_LEFT,
        top = above.top + above.height + COVER_FAILED_GAP,
        width = COVER_NOTE_WIDTH,
        height = COVER_NOTICE_HEIGHT,
    )

val COVER_LEAF = CoverBox(COVER_LEAF_LEFT, COVER_LEAF_TOP, COVER_LEAF_WIDTH, COVER_LEAF_HEIGHT)
val COVER_TITLE = CoverBox(COVER_TITLE_LEFT, COVER_TITLE_TOP, COVER_TITLE_WIDTH, COVER_TITLE_HEIGHT)
val COVER_SLOGAN = CoverBox(COVER_SLOGAN_LEFT, COVER_SLOGAN_TOP, COVER_SLOGAN_WIDTH, COVER_SLOGAN_HEIGHT)
val COVER_GOOGLE = CoverBox(COVER_GOOGLE_LEFT, COVER_GOOGLE_TOP, COVER_GOOGLE_WIDTH, COVER_GOOGLE_HEIGHT)
val COVER_DIVIDER = CoverBox(COVER_DIVIDER_LEFT, COVER_DIVIDER_TOP, COVER_DIVIDER_WIDTH, COVER_DIVIDER_HEIGHT)
val COVER_GROUP = CoverBox(COVER_GROUP_LEFT, COVER_GROUP_TOP, COVER_GROUP_WIDTH, COVER_GROUP_HEIGHT)
val COVER_EMAIL = CoverBox(COVER_EMAIL_LEFT, COVER_EMAIL_TOP, COVER_EMAIL_WIDTH, COVER_EMAIL_HEIGHT)
val COVER_PASSWORD = CoverBox(COVER_PASSWORD_LEFT, COVER_PASSWORD_TOP, COVER_PASSWORD_WIDTH, COVER_PASSWORD_HEIGHT)
val COVER_SIGN_IN = CoverBox(COVER_SIGN_IN_LEFT, COVER_SIGN_IN_TOP, COVER_SIGN_IN_WIDTH, COVER_SIGN_IN_HEIGHT)
val COVER_CREATE = CoverBox(COVER_CREATE_LEFT, COVER_CREATE_TOP, COVER_CREATE_WIDTH, COVER_CREATE_HEIGHT)
val COVER_SIGN_IN_LINK =
    CoverBox(COVER_SIGN_IN_LINK_LEFT, COVER_SIGN_IN_LINK_TOP, COVER_SIGN_IN_LINK_WIDTH, COVER_SIGN_IN_LINK_HEIGHT)
val COVER_CREATE_LINK =
    CoverBox(COVER_CREATE_LINK_LEFT, COVER_CREATE_LINK_TOP, COVER_CREATE_LINK_WIDTH, COVER_CREATE_LINK_HEIGHT)
val COVER_SIGN_IN_UNDERLINE =
    CoverBox(
        COVER_SIGN_IN_UNDERLINE_LEFT,
        COVER_SIGN_IN_UNDERLINE_TOP,
        COVER_SIGN_IN_UNDERLINE_WIDTH,
        COVER_SIGN_IN_UNDERLINE_HEIGHT,
    )
val COVER_CREATE_UNDERLINE =
    CoverBox(
        COVER_CREATE_UNDERLINE_LEFT,
        COVER_CREATE_UNDERLINE_TOP,
        COVER_CREATE_UNDERLINE_WIDTH,
        COVER_CREATE_UNDERLINE_HEIGHT,
    )
val COVER_FORGOT = CoverBox(COVER_FORGOT_LEFT, COVER_FORGOT_TOP, COVER_FORGOT_WIDTH, COVER_FORGOT_HEIGHT)
val COVER_NOTE = CoverBox(COVER_NOTE_LEFT, COVER_NOTE_TOP, COVER_NOTE_WIDTH, COVER_NOTE_HEIGHT)
