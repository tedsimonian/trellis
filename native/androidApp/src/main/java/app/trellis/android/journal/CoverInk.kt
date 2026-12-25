package app.trellis.android.journal

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.wrapContentWidth
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.PlatformTextStyle
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import app.trellis.COVER_BOX_WOBBLE
import app.trellis.COVER_FIELD_RADIUS
import app.trellis.COVER_GROUP_RADIUS
import app.trellis.COVER_GROUP_SEED
import app.trellis.COVER_OR_FONT
import app.trellis.COVER_OR_LEFT_SEED
import app.trellis.COVER_OR_RIGHT_SEED
import app.trellis.COVER_OR_RISE
import app.trellis.COVER_RULE_WOBBLE
import app.trellis.COVER_STROKE
import app.trellis.COVER_UNDERLINE_SEED
import app.trellis.COVER_UNDERLINE_WOBBLE
import app.trellis.CoverPoint
import app.trellis.CoverStrokeFrame
import app.trellis.android.R
import app.trellis.coverOvalPoints
import app.trellis.coverRoundRectPoints
import app.trellis.coverRulePoints

const val COVER_MARK_SIDE = 192f
const val COVER_MARK_LEFT = 46f
const val COVER_MARK_TOP = 13f
const val COVER_MARK_WIDTH = 99f
const val COVER_MARK_HEIGHT = 160f

data class CoverBoxInk(
    val color: Color,
    val seed: Float,
    val radius: Float,
    val scale: Float,
)

@Composable
fun CoverLeaf(modifier: Modifier = Modifier) {
    Image(
        painter = painterResource(R.drawable.trellis_mark),
        contentDescription = stringResource(R.string.trellis_logo),
        contentScale = ContentScale.FillBounds,
        modifier = modifier,
    )
}

@Composable
fun CoverHandText(
    text: String,
    size: TextUnit,
    color: Color,
    modifier: Modifier = Modifier,
) {
    androidx.compose.material3.Text(
        text = text,
        modifier = modifier,
        color = color,
        fontFamily = Handwritten,
        fontSize = size,
        style =
            TextStyle(
                lineHeight = size,
                platformStyle = PlatformTextStyle(includeFontPadding = false),
            ),
    )
}

@Composable
fun CoverCircledButton(
    label: String,
    onClick: () -> Unit,
    draw: CoverButtonDraw,
    modifier: Modifier = Modifier,
) {
    val colors = journalColors()
    Box(
        modifier =
            modifier
                .then(if (draw.hug) Modifier.wrapContentWidth() else Modifier)
                .clickable(onClick = onClick),
        contentAlignment = Alignment.Center,
    ) {
        Canvas(modifier = Modifier.matchParentSize()) {
            drawCoverStroke(
                points =
                    coverOvalPoints(
                        CoverStrokeFrame(
                            width = size.width,
                            height = size.height,
                            seed = draw.seed,
                            amplitude = COVER_BOX_WOBBLE * draw.scale,
                            stroke = COVER_STROKE * draw.scale,
                        ),
                    ),
                color = colors.ink,
                stroke = COVER_STROKE * draw.scale,
                close = true,
            )
        }
        CoverHandText(
            text = label,
            size = draw.fontSize,
            color = colors.ink,
            modifier = Modifier.padding(horizontal = draw.padX),
        )
    }
}

data class CoverButtonDraw(
    val seed: Float,
    val scale: Float,
    val fontSize: TextUnit,
    val padX: Dp,
    val hug: Boolean,
)

@Composable
fun CoverHandDrawnBox(
    ink: CoverBoxInk,
    modifier: Modifier = Modifier,
    content: @Composable BoxScope.() -> Unit,
) {
    Box(modifier = modifier) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            drawCoverStroke(
                points =
                    coverRoundRectPoints(
                        frame =
                            CoverStrokeFrame(
                                width = size.width,
                                height = size.height,
                                seed = ink.seed,
                                amplitude = COVER_BOX_WOBBLE * ink.scale,
                                stroke = COVER_STROKE * ink.scale,
                            ),
                        radius = ink.radius * ink.scale,
                    ),
                color = ink.color,
                stroke = COVER_STROKE * ink.scale,
                close = true,
            )
        }
        content()
    }
}

@Composable
fun CoverOrDivider(
    scale: Float,
    fontSize: TextUnit,
    modifier: Modifier = Modifier,
) {
    val colors = journalColors()
    Box(modifier = modifier, contentAlignment = Alignment.Center) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            val gap = size.width * COVER_OR_GAP_FRACTION
            val ruleWidth = (size.width - gap) / 2f
            drawRule(ruleWidth, size.height, COVER_OR_LEFT_SEED, scale, colors.ink, 0f)
            drawRule(ruleWidth, size.height, COVER_OR_RIGHT_SEED, scale, colors.ink, ruleWidth + gap)
        }
        CoverHandText(
            text = stringResource(R.string.sign_in_or),
            size = fontSize,
            color = colors.ink,
            modifier = Modifier.offset(y = (-COVER_OR_RISE * scale / LocalDensity.current.density).dp),
        )
    }
}

private const val COVER_OR_GAP_FRACTION = 0.12f

@Composable
fun CoverAccountLink(
    text: String,
    onClick: () -> Unit,
    draw: CoverLinkDraw,
    modifier: Modifier = Modifier,
) {
    val colors = journalColors()
    var textWidthPx by remember { mutableIntStateOf(0) }
    val density = LocalDensity.current
    Box(modifier = modifier.clickable(onClick = onClick).wrapContentWidth()) {
        CoverHandText(
            text = text,
            size = draw.fontSize,
            color = colors.mute,
            modifier = Modifier.onSizeChanged { textWidthPx = it.width },
        )
        Canvas(
            modifier =
                Modifier
                    .align(Alignment.BottomStart)
                    .padding(top = draw.underlineTop)
                    .width(with(density) { textWidthPx.toDp() })
                    .fillMaxSize(),
        ) {
            drawCoverStroke(
                points =
                    coverRulePoints(
                        CoverStrokeFrame(
                            width = size.width,
                            height = size.height,
                            seed = COVER_UNDERLINE_SEED,
                            amplitude = COVER_UNDERLINE_WOBBLE * draw.scale,
                            stroke = COVER_STROKE * draw.scale,
                        ),
                    ),
                color = colors.mute,
                stroke = COVER_STROKE * draw.scale * COVER_UNDERLINE_STROKE,
                close = false,
            )
        }
    }
}

data class CoverLinkDraw(
    val scale: Float,
    val fontSize: TextUnit,
    val underlineTop: Dp,
)

private const val COVER_UNDERLINE_STROKE = 0.7f

private fun DrawScope.drawRule(
    width: Float,
    height: Float,
    seed: Float,
    scale: Float,
    color: Color,
    originX: Float,
) {
    drawCoverStroke(
        points =
            coverRulePoints(
                CoverStrokeFrame(
                    width = width,
                    height = height,
                    seed = seed,
                    amplitude = COVER_RULE_WOBBLE * scale,
                    stroke = COVER_STROKE * scale,
                ),
            ),
        color = color,
        stroke = COVER_STROKE * scale,
        close = false,
        originX = originX,
    )
}

private fun DrawScope.drawCoverStroke(
    points: List<CoverPoint>,
    color: Color,
    stroke: Float,
    close: Boolean,
    originX: Float = 0f,
) {
    val path = Path()
    points.forEachIndexed { index, point ->
        if (index == 0) {
            path.moveTo(point.x + originX, point.y)
        } else {
            path.lineTo(point.x + originX, point.y)
        }
    }
    if (close) {
        path.close()
    }
    drawPath(
        path = path,
        color = color,
        style = Stroke(width = stroke, cap = StrokeCap.Round, join = StrokeJoin.Round),
    )
}

fun coverFieldInk(
    seed: Float,
    scale: Float,
    color: Color,
): CoverBoxInk = CoverBoxInk(color = color, seed = seed, radius = COVER_FIELD_RADIUS, scale = scale)

fun coverGroupInk(
    scale: Float,
    color: Color,
): CoverBoxInk =
    CoverBoxInk(
        color = color,
        seed = COVER_GROUP_SEED,
        radius = COVER_GROUP_RADIUS,
        scale = scale,
    )
