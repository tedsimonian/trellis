package app.trellis.android.journal

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import app.trellis.android.R
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin

private val CoverLeafSize = 30.dp
private const val INK_STROKE_DP = 1.6f
private const val WOBBLE_PX = 1.2f
private const val ROUND_RECT_STEPS = 56
private const val LINE_STEPS = 28
private val CoverButtonPadX = 18.dp
private val CoverButtonPadY = 1.dp
private val CoverBoxPadX = 12.dp
private val CoverBoxPadY = 4.dp
private val CoverLinkStroke = 1.6.dp
private val CoverButtonOuterPad = 2.dp

data class CoverBoxInk(
    val color: Color,
    val seed: Int,
)

@Composable
fun CoverLeaf(modifier: Modifier = Modifier) {
    Image(
        painter = painterResource(R.drawable.trellis_mark),
        contentDescription = stringResource(R.string.trellis_logo),
        modifier = modifier.size(CoverLeafSize),
    )
}

@Composable
fun CoverCircledButton(
    label: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val colors = journalColors()
    Box(
        modifier =
            modifier
                .clickable(onClick = onClick)
                .padding(CoverButtonOuterPad),
        contentAlignment = Alignment.Center,
    ) {
        Canvas(modifier = Modifier.matchParentSize()) {
            drawPath(
                path = handDrawnOval(size.width, size.height, seed = label.hashCode()),
                color = colors.ink,
                style = Stroke(width = INK_STROKE_DP.dp.toPx(), cap = StrokeCap.Round, join = StrokeJoin.Round),
            )
        }
        HandText(
            text = label,
            size = SmallSize,
            modifier = Modifier.padding(horizontal = CoverButtonPadX, vertical = CoverButtonPadY),
        )
    }
}

@Composable
fun CoverHandDrawnBox(
    ink: CoverBoxInk,
    modifier: Modifier = Modifier,
    content: @Composable () -> Unit,
) {
    Box(modifier = modifier) {
        Canvas(modifier = Modifier.matchParentSize()) {
            drawPath(
                path = handDrawnRoundRect(size.width, size.height, radius = 12.dp.toPx(), seed = ink.seed),
                color = ink.color,
                style = Stroke(width = INK_STROKE_DP.dp.toPx(), cap = StrokeCap.Round, join = StrokeJoin.Round),
            )
        }
        Box(modifier = Modifier.padding(horizontal = CoverBoxPadX, vertical = CoverBoxPadY)) {
            content()
        }
    }
}

@Composable
fun CoverOrDivider(modifier: Modifier = Modifier) {
    val colors = journalColors()
    Box(modifier = modifier.fillMaxWidth().height(28.dp), contentAlignment = Alignment.Center) {
        Canvas(modifier = Modifier.matchParentSize()) {
            val midY = size.height / 2f
            val gap = 28.dp.toPx()
            val inset = 4.dp.toPx()
            drawPath(
                path = handDrawnLine(inset, midY, size.width / 2f - gap, midY, seed = 3),
                color = colors.ink,
                style = Stroke(width = INK_STROKE_DP.dp.toPx(), cap = StrokeCap.Round),
            )
            drawPath(
                path = handDrawnLine(size.width / 2f + gap, midY, size.width - inset, midY, seed = 9),
                color = colors.ink,
                style = Stroke(width = INK_STROKE_DP.dp.toPx(), cap = StrokeCap.Round),
            )
        }
        HandText(text = stringResource(R.string.sign_in_or), size = SmallSize, color = colors.mute)
    }
}

@Composable
fun CoverAccountLink(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val colors = journalColors()
    var widthPx by remember { mutableIntStateOf(0) }
    Column(
        modifier = modifier.clickable(onClick = onClick),
    ) {
        HandText(
            text = text,
            size = CoverLinkSize,
            color = colors.mute,
            modifier = Modifier.onSizeChanged { widthPx = it.width },
        )
        Canvas(modifier = Modifier.fillMaxWidth().height(6.dp)) {
            val lineWidth = widthPx.toFloat().coerceAtMost(size.width)
            if (lineWidth <= 0f) return@Canvas
            drawPath(
                path = handDrawnLine(0f, 2.dp.toPx(), lineWidth, 2.4.dp.toPx(), seed = text.hashCode()),
                color = colors.mute,
                style = Stroke(width = CoverLinkStroke.toPx(), cap = StrokeCap.Round),
            )
        }
    }
}

private fun handDrawnOval(
    width: Float,
    height: Float,
    seed: Int,
): Path {
    val path = Path()
    val cx = width / 2f
    val cy = height / 2f
    val rx = (width / 2f) - 3f
    val ry = (height / 2f) - 3f
    val steps = 40
    for (index in 0..steps) {
        val t = (index.toFloat() / steps) * (PI.toFloat() * 2f)
        val wobble = wobbleAt(index, seed) * WOBBLE_PX
        val point = Offset(cx + cos(t) * (rx + wobble), cy + sin(t) * (ry + wobble * 0.7f))
        if (index == 0) path.moveTo(point.x, point.y) else path.lineTo(point.x, point.y)
    }
    path.close()
    return path
}

private data class DrawnRect(
    val width: Float,
    val height: Float,
    val radius: Float,
    val seed: Int,
)

private fun handDrawnRoundRect(
    width: Float,
    height: Float,
    radius: Float,
    seed: Int,
): Path = handDrawnRoundRect(DrawnRect(width, height, radius, seed))

private fun handDrawnRoundRect(rect: DrawnRect): Path {
    val path = Path()
    val inset = 3f
    val left = inset
    val top = inset
    val right = rect.width - inset
    val bottom = rect.height - inset
    val radius = rect.radius.coerceAtMost((right - left) / 4f).coerceAtMost((bottom - top) / 4f)
    val points = ArrayList<Offset>(ROUND_RECT_STEPS)
    sampleRoundRect(points, RoundRectSample(left, top, right, bottom, radius))
    points.forEachIndexed { index, point ->
        val dx = wobbleAt(index, rect.seed) * WOBBLE_PX
        val dy = wobbleAt(index + 17, rect.seed) * WOBBLE_PX
        if (index == 0) path.moveTo(point.x + dx, point.y + dy) else path.lineTo(point.x + dx, point.y + dy)
    }
    path.close()
    return path
}

private data class RoundRectSample(
    val left: Float,
    val top: Float,
    val right: Float,
    val bottom: Float,
    val radius: Float,
)

private fun sampleRoundRect(
    points: MutableList<Offset>,
    box: RoundRectSample,
) {
    val side = ROUND_RECT_STEPS / 4
    sampleLine(points, Offset(box.left + box.radius, box.top), Offset(box.right - box.radius, box.top), side)
    sampleArc(points, Offset(box.right - box.radius, box.top + box.radius), box.radius, -90f, 0f, side)
    sampleLine(points, Offset(box.right, box.top + box.radius), Offset(box.right, box.bottom - box.radius), side)
    sampleArc(points, Offset(box.right - box.radius, box.bottom - box.radius), box.radius, 0f, 90f, side)
    sampleLine(points, Offset(box.right - box.radius, box.bottom), Offset(box.left + box.radius, box.bottom), side)
    sampleArc(points, Offset(box.left + box.radius, box.bottom - box.radius), box.radius, 90f, 180f, side)
    sampleLine(points, Offset(box.left, box.bottom - box.radius), Offset(box.left, box.top + box.radius), side)
    sampleArc(points, Offset(box.left + box.radius, box.top + box.radius), box.radius, 180f, 270f, side)
}

private fun sampleLine(
    points: MutableList<Offset>,
    start: Offset,
    end: Offset,
    steps: Int,
) {
    for (index in 0 until steps) {
        val t = index.toFloat() / steps
        points.add(Offset(start.x + (end.x - start.x) * t, start.y + (end.y - start.y) * t))
    }
}

private data class ArcSample(
    val center: Offset,
    val radius: Float,
    val startDeg: Float,
    val endDeg: Float,
    val steps: Int,
)

private fun sampleArc(
    points: MutableList<Offset>,
    center: Offset,
    radius: Float,
    startDeg: Float,
    endDeg: Float,
    steps: Int,
) {
    sampleArc(points, ArcSample(center, radius, startDeg, endDeg, steps))
}

private fun sampleArc(
    points: MutableList<Offset>,
    arc: ArcSample,
) {
    for (index in 0 until arc.steps) {
        val t = index.toFloat() / arc.steps
        val deg = arc.startDeg + (arc.endDeg - arc.startDeg) * t
        val rad = Math.toRadians(deg.toDouble())
        points.add(
            Offset(
                arc.center.x + (cos(rad) * arc.radius).toFloat(),
                arc.center.y + (sin(rad) * arc.radius).toFloat(),
            ),
        )
    }
}

private fun handDrawnLine(
    startX: Float,
    startY: Float,
    endX: Float,
    endY: Float,
    seed: Int,
): Path {
    val path = Path()
    for (index in 0..LINE_STEPS) {
        val t = index.toFloat() / LINE_STEPS
        val x = startX + (endX - startX) * t
        val y = startY + (endY - startY) * t + wobbleAt(index, seed) * WOBBLE_PX
        if (index == 0) path.moveTo(x, y) else path.lineTo(x, y)
    }
    return path
}

private fun wobbleAt(
    index: Int,
    seed: Int,
): Float {
    val n = ((index + 3) * 37 + seed * 17) % 23
    return (n / 11f) - 1f
}
