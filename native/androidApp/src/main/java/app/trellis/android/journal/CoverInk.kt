package app.trellis.android.journal

import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.graphics.Typeface
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.ime
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.relocation.BringIntoViewRequester
import androidx.compose.foundation.relocation.bringIntoViewRequester
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.layout.layout
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.text
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.unit.Constraints
import app.trellis.COVER_BODY_FONT
import app.trellis.COVER_DIVIDER_HEIGHT
import app.trellis.COVER_LEAF
import app.trellis.COVER_LINK_FONT
import app.trellis.COVER_LINK_TOUCH
import app.trellis.COVER_LINK_UNDERLINE_GAP
import app.trellis.COVER_MARK_LEAF_HEIGHT
import app.trellis.COVER_MARK_LEAF_LEFT
import app.trellis.COVER_MARK_LEAF_TOP
import app.trellis.COVER_MARK_SIDE
import app.trellis.COVER_NOTE_LINE_HEIGHT
import app.trellis.COVER_OR_FONT
import app.trellis.COVER_OR_GAP
import app.trellis.COVER_OR_LEFT_SEED
import app.trellis.COVER_OR_RIGHT_SEED
import app.trellis.COVER_SIGN_IN_UNDERLINE_HEIGHT
import app.trellis.COVER_STROKE
import app.trellis.COVER_UNDERLINE_SEED
import app.trellis.COVER_UNDERLINE_STROKE
import app.trellis.CoverBox
import app.trellis.CoverStrokeBox
import app.trellis.android.R
import app.trellis.coverOvalPoints
import app.trellis.coverPaperBox
import app.trellis.coverPaperLength
import app.trellis.coverRoundRectPoints
import app.trellis.coverRulePoints
import kotlin.math.ceil
import kotlin.math.roundToInt

@Composable
fun CoverTrellisLeaf(
    paperWidth: Float,
    modifier: Modifier = Modifier,
) {
    val leaf = coverPaperBox(COVER_LEAF, paperWidth)
    val side = leaf.height * COVER_MARK_SIDE / COVER_MARK_LEAF_HEIGHT
    Image(
        painter = painterResource(R.drawable.trellis_mark),
        contentDescription = stringResource(R.string.trellis_logo),
        contentScale = ContentScale.FillBounds,
        modifier =
            modifier.coverPixels(
                left = leaf.left - side * COVER_MARK_LEAF_LEFT / COVER_MARK_SIDE,
                top = leaf.top - side * COVER_MARK_LEAF_TOP / COVER_MARK_SIDE,
                width = side,
                height = side,
            ),
    )
}

@Composable
fun CoverHandLabel(
    text: String,
    sizePx: Float,
    color: Color,
    modifier: Modifier = Modifier,
) {
    val typeface = coverTypeface()
    val ink = remember(text, sizePx, typeface) { coverInkBounds(text, sizePx, typeface) }
    Canvas(
        modifier =
            modifier
                .semantics { this.text = AnnotatedString(text) }
                .widthPx(ink.width)
                .heightPx(ink.height),
    ) {
        drawContext.canvas.nativeCanvas.drawText(
            text,
            -ink.left,
            -ink.top,
            coverPaint(typeface, sizePx, color),
        )
    }
}

@Composable
fun CoverHandCentered(
    text: String,
    sizePx: Float,
    color: Color,
    modifier: Modifier = Modifier,
) {
    val typeface = coverTypeface()
    Canvas(modifier = modifier.fillMaxSize().semantics { this.text = AnnotatedString(text) }) {
        val paint = coverPaint(typeface, sizePx, color)
        val bounds = coverGlyphBounds(text, paint)
        val x = (size.width - bounds.width()) / 2f - bounds.left
        val y = (size.height - bounds.height()) / 2f - bounds.top
        drawContext.canvas.nativeCanvas.drawText(text, x, y, paint)
    }
}

@Composable
fun CoverInkButton(
    label: String,
    paperWidth: Float,
    seed: Float,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val colors = journalColors()
    Box(
        modifier = modifier.clickable(role = Role.Button, onClick = onClick),
        contentAlignment = Alignment.Center,
    ) {
        CoverStrokeOval(paperWidth = paperWidth, seed = seed, color = colors.ink)
        CoverHandCentered(
            text = label,
            sizePx = coverPaperLength(COVER_BODY_FONT, paperWidth),
            color = colors.ink,
        )
    }
}

@Composable
fun CoverStrokeOval(
    paperWidth: Float,
    seed: Float,
    color: Color,
    modifier: Modifier = Modifier,
) {
    CoverPackedStroke(
        packed = { width, height ->
            coverOvalPoints(CoverStrokeBox(width, height, paperWidth), seed)
        },
        paperWidth = paperWidth,
        color = color,
        stroke = COVER_STROKE,
        modifier = modifier,
    )
}

@Composable
fun CoverStrokeRoundRect(
    paperWidth: Float,
    corner: Float,
    seed: Float,
    color: Color,
    modifier: Modifier = Modifier,
) {
    CoverPackedStroke(
        packed = { width, height ->
            coverRoundRectPoints(
                CoverStrokeBox(width, height, paperWidth),
                coverPaperLength(corner, paperWidth),
                seed,
            )
        },
        paperWidth = paperWidth,
        color = color,
        stroke = COVER_STROKE,
        modifier = modifier,
    )
}

@Composable
fun CoverStrokeRule(
    paperWidth: Float,
    seed: Float,
    color: Color,
    stroke: Float,
    modifier: Modifier = Modifier,
) {
    CoverPackedStroke(
        packed = { width, height ->
            coverRulePoints(CoverStrokeBox(width, height, paperWidth), seed)
        },
        paperWidth = paperWidth,
        color = color,
        stroke = stroke,
        modifier = modifier,
    )
}

@Composable
fun CoverOrDivider(
    paperWidth: Float,
    modifier: Modifier = Modifier,
) {
    val colors = journalColors()
    val ruleHeight = coverPaperLength(COVER_DIVIDER_HEIGHT, paperWidth)
    val gap = coverPaperLength(COVER_OR_GAP, paperWidth)
    Row(
        modifier = modifier.fillMaxSize(),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        CoverStrokeRule(
            paperWidth = paperWidth,
            seed = COVER_OR_LEFT_SEED,
            color = colors.ink,
            stroke = COVER_STROKE,
            modifier = Modifier.weight(1f).heightPx(ruleHeight),
        )
        Spacer(modifier = Modifier.widthPx(gap))
        CoverHandLabel(
            text = stringResource(R.string.sign_in_or),
            sizePx = coverPaperLength(COVER_OR_FONT, paperWidth),
            color = colors.ink,
        )
        Spacer(modifier = Modifier.widthPx(gap))
        CoverStrokeRule(
            paperWidth = paperWidth,
            seed = COVER_OR_RIGHT_SEED,
            color = colors.ink,
            stroke = COVER_STROKE,
            modifier = Modifier.weight(1f).heightPx(ruleHeight),
        )
    }
}

@Composable
fun CoverAccountLink(
    text: String,
    paperWidth: Float,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    CoverHandLabel(
        text = text,
        sizePx = coverPaperLength(COVER_LINK_FONT, paperWidth),
        color = journalColors().mute,
        modifier = modifier.clickable(role = Role.Button, onClick = onClick),
    )
}

@Composable
fun CoverInkLink(
    text: String,
    paperWidth: Float,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val touch = with(LocalDensity.current) { coverPaperLength(COVER_LINK_TOUCH, paperWidth).toDp() }
    Column(
        modifier =
            modifier
                .clickable(role = Role.Button, onClick = onClick)
                .padding(vertical = touch)
                .width(IntrinsicSize.Max),
    ) {
        CoverHandLabel(
            text = text,
            sizePx = coverPaperLength(COVER_LINK_FONT, paperWidth),
            color = journalColors().mute,
        )
        Spacer(modifier = Modifier.heightPx(coverPaperLength(COVER_LINK_UNDERLINE_GAP, paperWidth)))
        CoverUnderline(
            paperWidth = paperWidth,
            modifier = Modifier.fillMaxWidth().heightPx(coverPaperLength(COVER_SIGN_IN_UNDERLINE_HEIGHT, paperWidth)),
        )
    }
}

/**
 * Writes wrapping cover text in the journal hand. It is sized to the paper, not to the phone's font
 * setting, like every other mark on the cover.
 */
@Composable
fun CoverHandNote(
    text: String,
    paperWidth: Float,
    color: Color,
    modifier: Modifier = Modifier,
) {
    val density = LocalDensity.current
    BasicText(
        text = text,
        modifier = modifier,
        style =
            with(density) {
                TextStyle(
                    fontFamily = Handwritten,
                    fontSize = coverPaperLength(COVER_BODY_FONT, paperWidth).toSp(),
                    lineHeight = coverPaperLength(COVER_NOTE_LINE_HEIGHT, paperWidth).toSp(),
                    color = color,
                )
            },
    )
}

@Composable
fun CoverUnderline(
    paperWidth: Float,
    modifier: Modifier = Modifier,
) {
    CoverStrokeRule(
        paperWidth = paperWidth,
        seed = COVER_UNDERLINE_SEED,
        color = journalColors().mute,
        stroke = COVER_UNDERLINE_STROKE,
        modifier = modifier,
    )
}

data class CoverPlace(
    val paperWidth: Float,
)

fun CoverPlace.placed(cover: CoverBox): CoverBox = coverPaperBox(cover, paperWidth)

fun Modifier.coverBox(placed: CoverBox): Modifier =
    coverPixels(
        left = placed.left,
        top = placed.top,
        width = placed.width,
        height = placed.height,
    )

/**
 * Scrolls this mark into view whenever the keyboard moves. It must sit inside a scrolling page.
 */
@Composable
internal fun Modifier.aboveKeyboard(): Modifier {
    val view = remember { BringIntoViewRequester() }
    val keyboardHeight = WindowInsets.ime.getBottom(LocalDensity.current)
    LaunchedEffect(keyboardHeight) {
        if (keyboardHeight > 0) view.bringIntoView()
    }
    return bringIntoViewRequester(view)
}

fun Modifier.coverAt(
    left: Float,
    top: Float,
): Modifier =
    layout { measurable, constraints ->
        val child = measurable.measure(constraints.copy(minWidth = 0, minHeight = 0))
        layout(constraints.maxWidth, constraints.maxHeight) {
            child.place(left.roundToInt(), top.roundToInt())
        }
    }

fun Modifier.coverPixels(
    left: Float,
    top: Float,
    width: Float,
    height: Float,
): Modifier =
    layout { measurable, constraints ->
        val childWidth = width.roundToInt().coerceAtLeast(1)
        val childHeight = height.roundToInt().coerceAtLeast(1)
        val child = measurable.measure(Constraints.fixed(childWidth, childHeight))
        layout(constraints.maxWidth, constraints.maxHeight) {
            child.place(left.roundToInt(), top.roundToInt())
        }
    }

internal fun Modifier.widthPx(pixels: Float): Modifier =
    layout { measurable, constraints ->
        val width = pixels.roundToInt().coerceAtLeast(1)
        val child = measurable.measure(Constraints.fixedWidth(width).copy(maxHeight = constraints.maxHeight))
        layout(width, child.height) {
            child.place(0, 0)
        }
    }

internal fun Modifier.heightPx(pixels: Float): Modifier =
    layout { measurable, constraints ->
        val height = pixels.roundToInt().coerceAtLeast(1)
        val child = measurable.measure(constraints.copy(minHeight = height, maxHeight = height))
        layout(child.width, height) {
            child.place(0, 0)
        }
    }

@Composable
private fun CoverPackedStroke(
    packed: (Float, Float) -> FloatArray,
    paperWidth: Float,
    color: Color,
    stroke: Float,
    modifier: Modifier = Modifier,
) {
    Canvas(modifier = modifier.fillMaxSize()) {
        val paint =
            Paint(Paint.ANTI_ALIAS_FLAG).apply {
                style = Paint.Style.STROKE
                strokeWidth = coverPaperLength(stroke, paperWidth)
                strokeCap = Paint.Cap.ROUND
                strokeJoin = Paint.Join.ROUND
                this.color = color.toArgb()
            }
        drawContext.canvas.nativeCanvas.drawPath(
            packedAndroidPath(packed(size.width, size.height)),
            paint,
        )
    }
}

private fun packedAndroidPath(packed: FloatArray): Path {
    val path = Path()
    var index = 0
    while (index + 1 < packed.size) {
        if (index == 0) {
            path.moveTo(packed[index], packed[index + 1])
        } else {
            path.lineTo(packed[index], packed[index + 1])
        }
        index += 2
    }
    return path
}

@Composable
private fun coverTypeface(): Typeface {
    val context = LocalContext.current
    return remember(context) {
        context.resources.getFont(R.font.caveat)
    }
}

private fun coverPaint(
    typeface: Typeface,
    sizePx: Float,
    color: Color,
): Paint =
    Paint(Paint.ANTI_ALIAS_FLAG or Paint.SUBPIXEL_TEXT_FLAG or Paint.LINEAR_TEXT_FLAG).apply {
        this.typeface = typeface
        textSize = sizePx
        this.color = color.toArgb()
        hinting = Paint.HINTING_OFF
        isLinearText = true
        isSubpixelText = true
    }

private data class CoverInkBounds(
    val left: Float,
    val top: Float,
    val width: Float,
    val height: Float,
)

private fun coverInkBounds(
    text: String,
    sizePx: Float,
    typeface: Typeface,
): CoverInkBounds {
    val paint = coverPaint(typeface, sizePx, Color.Black)
    val bounds = coverGlyphBounds(text, paint)
    return CoverInkBounds(
        left = bounds.left,
        top = bounds.top,
        width = ceil(bounds.width()).coerceAtLeast(1f),
        height = ceil(bounds.height()).coerceAtLeast(1f),
    )
}

private fun coverGlyphBounds(
    text: String,
    paint: Paint,
): RectF {
    val path = Path()
    paint.getTextPath(text, 0, text.length, 0f, 0f, path)
    val bounds = RectF()
    path.computeBounds(bounds, true)
    return bounds
}
