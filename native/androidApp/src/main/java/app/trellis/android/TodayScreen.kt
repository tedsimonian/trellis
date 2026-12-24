package app.trellis.android

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.slideInVertically
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import app.trellis.ConnectionReport
import app.trellis.LiveServices
import app.trellis.TaskTone
import app.trellis.TodayTask
import app.trellis.sampleTodayPlan
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

private val CardShape = RoundedCornerShape(20.dp)

@Composable
fun TodayScreen(services: LiveServices) {
    val plan = remember { sampleTodayPlan() }
    var shown by remember { mutableStateOf(false) }
    var report by remember { mutableStateOf<ConnectionReport?>(null) }
    LaunchedEffect(Unit) {
        shown = true
        report = withContext(Dispatchers.IO) { services.connect() }
    }

    Column(
        modifier =
            Modifier
                .fillMaxSize()
                .background(MaterialTheme.colorScheme.background)
                .safeDrawingPadding()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 24.dp, vertical = 28.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        Text(text = plan.greeting, style = MaterialTheme.typography.displaySmall)
        Text(text = plan.placeLine, style = MaterialTheme.typography.bodyLarge)
        ConnectionLines(report)
        Spacer(Modifier.height(8.dp))
        plan.tasks.forEachIndexed { index, task ->
            AnimatedVisibility(
                visible = shown,
                enter =
                    fadeIn() +
                        slideInVertically { fullHeight -> fullHeight / 6 + index * 12 },
            ) {
                TaskCard(task)
            }
        }
    }
}

@Composable
private fun ConnectionLines(report: ConnectionReport?) {
    val lines = report?.lines() ?: listOf("Checking the garden services.")
    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
        lines.forEach { line ->
            Text(text = line, style = MaterialTheme.typography.bodyMedium)
        }
    }
}

@Composable
private fun TaskCard(task: TodayTask) {
    Column(
        modifier =
            Modifier
                .fillMaxWidth()
                .clip(CardShape)
                .background(toneSurface(task.tone))
                .padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Text(text = task.title, style = MaterialTheme.typography.titleLarge, color = toneInk(task.tone))
        Text(text = task.detail, style = MaterialTheme.typography.bodyMedium)
    }
}

private fun toneSurface(tone: TaskTone): Color =
    when (tone) {
        TaskTone.Cold -> Color(0xFFE2ECFC)
        TaskTone.Due -> Color(0xFFF9E8D8)
        TaskTone.Growth -> Color(0xFFE4EEDE)
    }

private fun toneInk(tone: TaskTone): Color =
    when (tone) {
        TaskTone.Cold -> Color(0xFF004F81)
        TaskTone.Due -> Color(0xFF6D3E00)
        TaskTone.Growth -> Color(0xFF2C5519)
    }

