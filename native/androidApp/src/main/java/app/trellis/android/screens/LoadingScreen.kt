package app.trellis.android.screens

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import app.trellis.android.R
import app.trellis.android.journal.GrowingPlant
import app.trellis.android.journal.HandText
import app.trellis.android.journal.JournalScaffold
import app.trellis.android.journal.SmallPlantLoader
import app.trellis.android.journal.journalColors

private val LOADING_SAYINGS =
    listOf(
        R.string.building_your_garden,
        R.string.digging_out,
        R.string.measuring_out_your_space,
        R.string.organizing_the_area,
        R.string.filling_pots,
        R.string.setting_up_tasks,
        R.string.generating_tasks,
    )

@Composable
fun LoadingScreen(stage: Int) {
    val colors = journalColors()
    val clamped = stage.coerceIn(0, LOADING_SAYINGS.lastIndex)
    JournalScaffold(scroll = false) {
        SetupHead(stringResource(R.string.garden_kicker))
        Column(
            modifier = Modifier.fillMaxSize(),
            verticalArrangement = Arrangement.Center,
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            GrowingPlant(stage = clamped)
            Spacer(Modifier.height(18.dp))
            Canvas(modifier = Modifier.fillMaxWidth().height(8.dp).padding(horizontal = 24.dp)) {
                val progress = (clamped + 1).toFloat() / LOADING_SAYINGS.size
                drawLine(colors.rule, Offset(0f, size.height / 2), Offset(size.width, size.height / 2), 6.dp.toPx())
                drawLine(colors.leaf, Offset(0f, size.height / 2), Offset(size.width * progress, size.height / 2), 6.dp.toPx())
            }
            Spacer(Modifier.height(14.dp))
            HandText(stringResource(LOADING_SAYINGS[clamped]))
        }
    }
}

@Composable
fun ShortWaitScreen() {
    JournalScaffold(scroll = false) {
        Column(
            modifier = Modifier.fillMaxSize(),
            verticalArrangement = Arrangement.Center,
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            SmallPlantLoader()
        }
    }
}
