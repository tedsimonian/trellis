package app.trellis.android.journal

import android.graphics.Paint
import android.graphics.Rect
import android.graphics.Typeface
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.Dp
import app.trellis.COVER_BODY_FONT
import app.trellis.COVER_DIVIDER_HEIGHT
import app.trellis.COVER_LEAF
import app.trellis.COVER_LINK_FONT
import app.trellis.COVER_MARK_LEAF_HEIGHT
import app.trellis.COVER_MARK_LEAF_LEFT
import app.trellis.COVER_MARK_LEAF_TOP
import app.trellis.COVER_MARK_SIDE
import app.trellis.COVER_OR_FONT
import app.trellis.COVER_OR_GAP
import app.trellis.COVER_OR_LEFT_SEED
import app.trellis.COVER_OR_RIGHT_SEED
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

@Composable
fun CoverTrellisLeaf(
    paperWidth: Float,
    modifier: Modifier = Modifier,
) {
    val leaf = coverPaperBox(COVER_LEAF, paperWidth)
    val density = LocalDensity.current.density
    val side = leaf.height * COVER_MARK_SIDE / COVER_MARK_LEAF_HEIGHT
    Image(
        painter = painterResource(R.drawable.trellis_mark),
        contentDescription = stringResource(R.string.trellis_logo),
        contentScale = ContentScale.FillBounds,
        modifier =
            modifier
                .offset(
                    x = Dp((leaf.left - side * COVER_MARK_LEAF_LEFT / COVER_MARK_SIDE) / density),
                    y = Dp((leaf.top - side * COVER_MARK_LEAF_TOP / COVER_MARK_SIDE) / density),
                ).width(Dp(side / density))
                .height(Dp(side / density)),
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
    val density = LocalDensity.current.density
    Canvas(
        modifier =
            modifier
                .width(Dp(ink.width / density))
                .height(Dp(ink.height / density)),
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
    Canvas(modifier = modifier.fillMaxSize()) {
        val paint = coverPaint(typeface, sizePx, color)
        val bounds = Rect()
        paint.getTextBounds(text, 0, text.length, bounds)
        val x = (size.width - (bounds.right - bounds.left)) / 2f - bounds.left
        val y = (size.height - (bounds.bottom - bounds.top)) / 2f - bounds.top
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
        modifier = modifier.clickable(onClick = onClick),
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
    val density = LocalDensity.current.density
    val ruleHeight = Dp(coverPaperLength(COVER_DIVIDER_HEIGHT, paperWidth) / density)
    val gap = Dp(coverPaperLength(COVER_OR_GAP, paperWidth) / density)
    Row(
        modifier = modifier,
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(gap),
    ) {
        CoverStrokeRule(
            paperWidth = paperWidth,
            seed = COVER_OR_LEFT_SEED,
            color = colors.ink,
            stroke = COVER_STROKE,
            modifier = Modifier.weight(1f).height(ruleHeight),
        )
        CoverHandLabel(
            text = stringResource(R.string.sign_in_or),
            sizePx = coverPaperLength(COVER_OR_FONT, paperWidth),
            color = colors.ink,
        )
        CoverStrokeRule(
            paperWidth = paperWidth,
            seed = COVER_OR_RIGHT_SEED,
            color = colors.ink,
            stroke = COVER_STROKE,
            modifier = Modifier.weight(1f).height(ruleHeight),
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
        modifier = modifier.clickable(onClick = onClick),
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
    val density: Float,
)

fun CoverPlace.dp(pixels: Float): Dp = Dp(pixels / density)

fun CoverPlace.box(cover: CoverBox): Modifier {
    val placed = coverPaperBox(cover, paperWidth)
    return Modifier
        .offset(x = dp(placed.left), y = dp(placed.top))
        .width(dp(placed.width))
        .height(dp(placed.height))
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
        drawPath(
            path = packedPath(packed(size.width, size.height)),
            color = color,
            style =
                Stroke(
                    width = coverPaperLength(stroke, paperWidth),
                    cap = StrokeCap.Round,
                    join = StrokeJoin.Round,
                ),
        )
    }
}

private fun packedPath(packed: FloatArray): Path {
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
    Paint(Paint.ANTI_ALIAS_FLAG).apply {
        this.typeface = typeface
        textSize = sizePx
        this.color = color.toArgb()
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
    val paint =
        Paint(Paint.ANTI_ALIAS_FLAG).apply {
            this.typeface = typeface
            textSize = sizePx
        }
    val bounds = Rect()
    paint.getTextBounds(text, 0, text.length, bounds)
    return CoverInkBounds(
        left = bounds.left.toFloat(),
        top = bounds.top.toFloat(),
        width = (bounds.right - bounds.left).toFloat().coerceAtLeast(1f),
        height = (bounds.bottom - bounds.top).toFloat().coerceAtLeast(1f),
    )
}
