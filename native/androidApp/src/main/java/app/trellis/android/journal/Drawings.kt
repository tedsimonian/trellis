package app.trellis.android.journal

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.unit.dp
import app.trellis.android.garden.WeatherKind

@Composable
fun LeafDrawing(modifier: Modifier = Modifier) {
    val colors = journalColors()
    Canvas(modifier = modifier.size(width = 16.dp, height = 22.dp)) {
        rotate(degrees = -18f) {
            val leaf = Path()
            leaf.moveTo(size.width * 0.5f, size.height)
            leaf.quadraticTo(0f, size.height * 0.5f, size.width * 0.5f, 0f)
            leaf.quadraticTo(size.width, size.height * 0.5f, size.width * 0.5f, size.height)
            drawPath(
                path = leaf,
                color = colors.leaf,
                style = Stroke(width = 1.4.dp.toPx(), cap = StrokeCap.Round),
            )
        }
    }
}

@Composable
fun WeatherDrawing(
    kind: WeatherKind,
    modifier: Modifier = Modifier,
) {
    val colors = journalColors()
    Canvas(modifier = modifier.size(28.dp)) {
        when (kind) {
            WeatherKind.Sunny -> {
                drawCircle(
                    color = colors.ink,
                    radius = size.minDimension * 0.22f,
                    center = Offset(size.width / 2f, size.height / 2f),
                    style = Stroke(width = 2.dp.toPx()),
                )
                val rays = 8
                for (index in 0 until rays) {
                    val angle = Math.toRadians(index * 45.0)
                    val inner = size.minDimension * 0.32f
                    val outer = size.minDimension * 0.46f
                    val cx = size.width / 2f
                    val cy = size.height / 2f
                    drawLine(
                        color = colors.ink,
                        start =
                            Offset(
                                cx + (inner * kotlin.math.cos(angle)).toFloat(),
                                cy + (inner * kotlin.math.sin(angle)).toFloat(),
                            ),
                        end =
                            Offset(
                                cx + (outer * kotlin.math.cos(angle)).toFloat(),
                                cy + (outer * kotlin.math.sin(angle)).toFloat(),
                            ),
                        strokeWidth = 2.dp.toPx(),
                        cap = StrokeCap.Round,
                    )
                }
            }

            WeatherKind.Overcast, WeatherKind.Foggy -> {
                drawOval(
                    color = colors.ink,
                    topLeft = Offset(size.width * 0.12f, size.height * 0.38f),
                    size = Size(size.width * 0.76f, size.height * 0.36f),
                    style = Stroke(width = 2.dp.toPx()),
                )
                if (kind == WeatherKind.Foggy) {
                    drawLine(
                        colors.mute,
                        Offset(size.width * 0.18f, size.height * 0.82f),
                        Offset(size.width * 0.82f, size.height * 0.82f),
                        strokeWidth = 2.dp.toPx(),
                    )
                }
            }

            WeatherKind.Rainy, WeatherKind.Snowy -> {
                drawOval(
                    color = colors.ink,
                    topLeft = Offset(size.width * 0.12f, size.height * 0.22f),
                    size = Size(size.width * 0.76f, size.height * 0.34f),
                    style = Stroke(width = 2.dp.toPx()),
                )
                drawLine(
                    colors.ink,
                    Offset(size.width * 0.32f, size.height * 0.64f),
                    Offset(size.width * 0.26f, size.height * 0.84f),
                    2.dp.toPx(),
                )
                drawLine(
                    colors.ink,
                    Offset(size.width * 0.52f, size.height * 0.64f),
                    Offset(size.width * 0.46f, size.height * 0.84f),
                    2.dp.toPx(),
                )
                drawLine(
                    colors.ink,
                    Offset(size.width * 0.72f, size.height * 0.64f),
                    Offset(size.width * 0.66f, size.height * 0.84f),
                    2.dp.toPx(),
                )
            }
        }
    }
}

@Composable
fun GrowingPlant(
    stage: Int,
    modifier: Modifier = Modifier,
) {
    val colors = journalColors()
    Canvas(modifier = modifier.size(72.dp)) {
        val cx = size.width / 2f
        val ground = size.height * 0.82f
        drawLine(colors.mute, Offset(size.width * 0.28f, ground), Offset(size.width * 0.72f, ground), 2.dp.toPx())
        if (stage <= 0) {
            drawOval(
                color = colors.leaf,
                topLeft = Offset(cx - 8.dp.toPx(), ground - 14.dp.toPx()),
                size = Size(16.dp.toPx(), 12.dp.toPx()),
            )
            return@Canvas
        }
        val stemTop = ground - (18 + stage * 8).dp.toPx()
        drawLine(colors.leaf, Offset(cx, ground), Offset(cx, stemTop), 3.dp.toPx(), StrokeCap.Round)
        if (stage >= 2) {
            drawOval(
                colors.leaf,
                Offset(cx - 18.dp.toPx(), stemTop + 6.dp.toPx()),
                Size(16.dp.toPx(), 10.dp.toPx()),
                style = Stroke(2.dp.toPx()),
            )
        }
        if (stage >= 3) {
            drawOval(
                colors.leaf,
                Offset(cx + 2.dp.toPx(), stemTop + 10.dp.toPx()),
                Size(16.dp.toPx(), 10.dp.toPx()),
                style = Stroke(2.dp.toPx()),
            )
        }
        if (stage >= 5) {
            drawCircle(colors.sticky, 6.dp.toPx(), Offset(cx, stemTop))
        }
    }
}

@Composable
fun SmallPlantLoader(modifier: Modifier = Modifier) {
    GrowingPlant(stage = 2, modifier = modifier)
}
