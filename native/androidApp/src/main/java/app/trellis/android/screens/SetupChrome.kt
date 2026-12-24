package app.trellis.android.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import app.trellis.android.R
import app.trellis.android.journal.CircledButton
import app.trellis.android.journal.HandText
import app.trellis.android.journal.LeafDrawing
import app.trellis.android.journal.SmallSize
import app.trellis.android.journal.journalColors

@Composable
fun SetupHead(
    kicker: String,
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        LeafDrawing()
        HandText(text = kicker, size = SmallSize, color = journalColors().mute)
    }
    Spacer(Modifier.height(18.dp))
}

@Composable
fun SetupNav(
    onBack: () -> Unit,
    onNext: () -> Unit,
    nextLabel: String = stringResource(R.string.next),
) {
    Spacer(Modifier.height(28.dp))
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
        CircledButton(label = stringResource(R.string.back), onClick = onBack)
        CircledButton(label = nextLabel, onClick = onNext)
    }
}

@Composable
fun ChoiceColumn(
    labels: List<Pair<String, Boolean>>,
    onChoose: (Int) -> Unit,
) {
    labels.forEachIndexed { index, (label, selected) ->
        CircledButton(
            label = label,
            selected = selected,
            onClick = { onChoose(index) },
            modifier = Modifier.padding(vertical = 4.dp),
        )
    }
}
