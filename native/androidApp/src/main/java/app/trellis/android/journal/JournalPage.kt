package app.trellis.android.journal

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import app.trellis.android.R

@Composable
fun JournalScaffold(
    modifier: Modifier = Modifier,
    scroll: Boolean = true,
    foot: Boolean = true,
    content: @Composable ColumnScope.() -> Unit,
) {
    val colors = journalColors()
    Box(
        modifier =
            modifier
                .fillMaxSize()
                .background(colors.field)
                .safeDrawingPadding()
                .padding(horizontal = 18.dp, vertical = 16.dp),
    ) {
        Box(
            modifier =
                Modifier
                    .fillMaxSize()
                    .background(colors.paper),
        ) {
            RuledPaper()
            val columnModifier =
                if (scroll) {
                    Modifier
                        .fillMaxSize()
                        .verticalScroll(rememberScrollState())
                        .padding(horizontal = 22.dp, vertical = 20.dp)
                } else {
                    Modifier
                        .fillMaxSize()
                        .padding(horizontal = 22.dp, vertical = 20.dp)
                }
            Column(modifier = columnModifier) {
                content()
                if (foot) {
                    Spacer(Modifier.height(28.dp))
                    Text(
                        text = stringResource(R.string.ai_can_make_mistakes),
                        color = colors.mute,
                        fontFamily = Handwritten,
                        fontSize = FootSize,
                        textAlign = TextAlign.Center,
                        modifier = Modifier.fillMaxWidth(),
                    )
                }
            }
        }
    }
}

@Composable
private fun RuledPaper() {
    val colors = journalColors()
    Canvas(modifier = Modifier.fillMaxSize()) {
        val gap = 28.dp.toPx()
        var y = 36.dp.toPx()
        while (y < size.height) {
            drawLine(
                color = colors.rule,
                start = Offset(0f, y),
                end = Offset(size.width, y),
                strokeWidth = 1.dp.toPx(),
            )
            y += gap
        }
    }
}

@Composable
fun HandText(
    text: String,
    modifier: Modifier = Modifier,
    size: androidx.compose.ui.unit.TextUnit = BodySize,
    color: androidx.compose.ui.graphics.Color = journalColors().ink,
    align: TextAlign = TextAlign.Start,
) {
    Text(
        text = text,
        modifier = modifier,
        color = color,
        fontFamily = Handwritten,
        fontSize = size,
        textAlign = align,
        style = TextStyle(lineHeight = size * 1.25f),
    )
}

@Composable
fun UnderlinedLink(
    text: String,
    modifier: Modifier = Modifier,
    onClick: () -> Unit,
) {
    val colors = journalColors()
    Column(modifier = modifier.clickable(onClick = onClick)) {
        HandText(text = text, size = SmallSize, color = colors.leaf)
        Canvas(modifier = Modifier.fillMaxWidth().height(3.dp)) {
            drawLine(
                color = colors.leaf,
                start = Offset(0f, 0f),
                end = Offset(text.length * 9.dp.toPx(), 0f),
                strokeWidth = 2.dp.toPx(),
                cap = StrokeCap.Round,
            )
        }
    }
}

@Composable
fun CircledButton(
    label: String,
    modifier: Modifier = Modifier,
    selected: Boolean = false,
    onClick: () -> Unit,
) {
    val colors = journalColors()
    Box(
        modifier =
            modifier
                .clickable(onClick = onClick)
                .padding(horizontal = 4.dp, vertical = 4.dp),
        contentAlignment = Alignment.Center,
    ) {
        Canvas(modifier = Modifier.matchParentSize()) {
            val path = Path()
            path.addOval(
                androidx.compose.ui.geometry.Rect(
                    left = 2.dp.toPx(),
                    top = 2.dp.toPx(),
                    right = size.width - 2.dp.toPx(),
                    bottom = size.height - 2.dp.toPx(),
                ),
            )
            drawPath(
                path = path,
                color = colors.ink,
                style = Stroke(width = if (selected) 3.dp.toPx() else 2.dp.toPx()),
            )
        }
        HandText(
            text = label,
            size = SmallSize,
            modifier = Modifier.padding(horizontal = 16.dp, vertical = 8.dp),
        )
    }
}
