package app.trellis.android.journal

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import app.trellis.android.R
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

const val ACCOUNT_HOLD_MS = 2000L

private const val RULE_GAP_DP = 28
private const val RULE_START_DP = 36
private val LINK_TAP_HEIGHT = 48.dp

@Composable
fun JournalScaffold(
    modifier: Modifier = Modifier,
    scroll: Boolean = true,
    foot: Boolean = true,
    ruled: Boolean? = null,
    contentInset: Boolean = true,
    paperAspect: Float? = null,
    bottom: (@Composable ColumnScope.() -> Unit)? = null,
    content: @Composable ColumnScope.() -> Unit,
) {
    val colors = journalColors()
    BoxWithConstraints(
        modifier =
            modifier
                .fillMaxSize()
                .background(colors.field)
                .safeDrawingPadding()
                .padding(horizontal = 18.dp, vertical = 16.dp),
    ) {
        val paperHeight =
            if (paperAspect == null) {
                maxHeight
            } else {
                maxWidth * paperAspect
            }
        Box(
            modifier =
                Modifier
                    .fillMaxWidth()
                    .height(paperHeight)
                    .background(colors.paper),
        ) {
            if (ruled ?: colors.ruled) {
                RuledPaper()
            }
            Column(
                modifier =
                    Modifier
                        .fillMaxSize()
                        .then(
                            if (contentInset) {
                                Modifier.padding(horizontal = 22.dp, vertical = 20.dp)
                            } else {
                                Modifier
                            },
                        ),
            ) {
                val bodyModifier =
                    if (scroll) {
                        Modifier
                            .weight(1f)
                            .fillMaxWidth()
                            .verticalScroll(rememberScrollState())
                    } else {
                        Modifier
                            .weight(1f)
                            .fillMaxWidth()
                    }
                Column(modifier = bodyModifier, content = content)
                bottom?.invoke(this)
                if (foot) {
                    Text(
                        text = stringResource(R.string.ai_can_make_mistakes),
                        color = colors.mute,
                        fontFamily = Handwritten,
                        fontSize = FootSize,
                        textAlign = TextAlign.Center,
                        modifier = Modifier.fillMaxWidth().padding(top = 12.dp),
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
        val gap = RULE_GAP_DP.dp.toPx()
        var y = RULE_START_DP.dp.toPx()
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
    maxLines: Int = Int.MAX_VALUE,
) {
    Text(
        text = text,
        modifier = modifier,
        color = color,
        fontFamily = Handwritten,
        fontSize = size,
        textAlign = align,
        maxLines = maxLines,
        softWrap = maxLines > 1,
        style = TextStyle(lineHeight = size * 1.28f),
    )
}

@Composable
fun UnderlinedLink(
    text: String,
    modifier: Modifier = Modifier,
    onClick: () -> Unit,
) {
    val colors = journalColors()
    Column(
        modifier =
            modifier
                .width(IntrinsicSize.Max)
                .heightIn(min = LINK_TAP_HEIGHT)
                .clickable(onClick = onClick),
        verticalArrangement = Arrangement.Center,
    ) {
        HandText(text = text, size = SmallSize, color = colors.ink)
        Canvas(modifier = Modifier.fillMaxWidth().height(3.dp)) {
            drawLine(
                color = colors.ink,
                start = Offset(0f, 0f),
                end = Offset(size.width, 0f),
                strokeWidth = 1.6.dp.toPx(),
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
                .padding(horizontal = 2.dp, vertical = 4.dp),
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
                style = Stroke(width = if (selected) 2.6.dp.toPx() else 1.8.dp.toPx()),
            )
        }
        HandText(
            text = label,
            size = ButtonSize,
            modifier = Modifier.padding(horizontal = 18.dp, vertical = 8.dp),
            maxLines = 1,
        )
    }
}

/**
 * Holds the confirm control until [ACCOUNT_HOLD_MS] has passed. A tap shorter than that does nothing.
 */
@Composable
fun HoldCircledButton(
    label: String,
    enabled: Boolean,
    onHeld: () -> Unit,
) {
    val colors = journalColors()
    val scope = rememberCoroutineScope()
    var holding by remember { mutableStateOf(false) }
    Box(
        modifier =
            Modifier
                .padding(horizontal = 2.dp, vertical = 4.dp)
                .pointerInput(enabled) {
                    detectTapGestures(
                        onPress = {
                            if (!enabled) return@detectTapGestures
                            holding = true
                            val job: Job =
                                scope.launch {
                                    delay(ACCOUNT_HOLD_MS)
                                    onHeld()
                                }
                            tryAwaitRelease()
                            job.cancel()
                            holding = false
                        },
                    )
                },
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
                color = if (enabled) colors.ink else colors.mute,
                style = Stroke(width = if (holding) 2.8.dp.toPx() else 1.8.dp.toPx()),
            )
        }
        HandText(
            text = label,
            size = ButtonSize,
            color = if (enabled) colors.ink else colors.mute,
            modifier = Modifier.padding(horizontal = 18.dp, vertical = 8.dp),
        )
    }
}
