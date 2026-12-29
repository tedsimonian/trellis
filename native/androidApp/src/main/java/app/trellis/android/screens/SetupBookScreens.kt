package app.trellis.android.screens

import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.unit.dp
import app.trellis.STARTED_AS_NOTE_LIMIT
import app.trellis.START_OTHER
import app.trellis.START_SEEDS
import app.trellis.START_YOUNG_PLANTS
import app.trellis.android.R
import app.trellis.android.journal.CircledButton
import app.trellis.android.journal.HandText
import app.trellis.android.journal.Handwritten
import app.trellis.android.journal.JournalScaffold
import app.trellis.android.journal.SmallSize
import app.trellis.android.journal.TitleSize
import app.trellis.android.journal.UnderlinedLink
import app.trellis.android.journal.journalColors

@Composable
fun GardenStartScreen(
    alreadyGrowing: Boolean?,
    onChoose: (Boolean) -> Unit,
    onBack: () -> Unit,
    onNext: () -> Unit,
) {
    JournalScaffold(bottom = { SetupNav(onBack, onNext) }) {
        SetupHead(stringResource(R.string.garden_kicker))
        HandText(stringResource(R.string.already_growing_ask), size = TitleSize)
        Spacer(Modifier.height(12.dp))
        CircledButton(
            label = stringResource(R.string.new_garden),
            selected = alreadyGrowing == false,
            onClick = { onChoose(false) },
        )
        Spacer(Modifier.height(8.dp))
        CircledButton(
            label = stringResource(R.string.already_growing),
            selected = alreadyGrowing == true,
            onClick = { onChoose(true) },
        )
    }
}

@Composable
fun DescribeGardenScreen(
    description: String,
    onDescription: (String) -> Unit,
    onSpeak: () -> Unit,
    onPhoto: () -> Unit,
    onBack: () -> Unit,
    onNext: () -> Unit,
) {
    val colors = journalColors()
    JournalScaffold(bottom = { SetupNav(onBack, onNext) }) {
        SetupHead(stringResource(R.string.garden_kicker))
        HandText(stringResource(R.string.describe_this_garden), size = TitleSize)
        Spacer(Modifier.height(8.dp))
        HandText(stringResource(R.string.describe_garden_hint), color = colors.mute)
        Spacer(Modifier.height(16.dp))
        BasicTextField(
            value = description,
            onValueChange = onDescription,
            textStyle = TextStyle(fontFamily = Handwritten, fontSize = TitleSize, color = colors.ink),
            cursorBrush = SolidColor(colors.ink),
            modifier = Modifier.fillMaxWidth(),
        )
        Spacer(Modifier.height(16.dp))
        CircledButton(stringResource(R.string.speak_the_garden), onClick = onSpeak)
        Spacer(Modifier.height(8.dp))
        CircledButton(stringResource(R.string.add_a_photo), onClick = onPhoto)
    }
}

@Composable
fun PlantsStartScreen(
    startMethod: String?,
    startedAsNote: String,
    onChoose: (String) -> Unit,
    onNote: (String) -> Unit,
    onBack: () -> Unit,
    onNext: () -> Unit,
) {
    val colors = journalColors()
    JournalScaffold(bottom = { SetupNav(onBack, onNext) }) {
        SetupHead(stringResource(R.string.garden_kicker))
        HandText(stringResource(R.string.seeds_or_young_plants), size = TitleSize)
        Spacer(Modifier.height(12.dp))
        CircledButton(
            label = stringResource(R.string.seeds),
            selected = startMethod == START_SEEDS,
            onClick = { onChoose(START_SEEDS) },
        )
        Spacer(Modifier.height(8.dp))
        CircledButton(
            label = stringResource(R.string.young_plants),
            selected = startMethod == START_YOUNG_PLANTS,
            onClick = { onChoose(START_YOUNG_PLANTS) },
        )
        Spacer(Modifier.height(16.dp))
        UnderlinedLink(stringResource(R.string.other_start), onClick = { onChoose(START_OTHER) })
        if (startMethod == START_OTHER) {
            Spacer(Modifier.height(10.dp))
            BasicTextField(
                value = startedAsNote,
                onValueChange = { onNote(it.take(STARTED_AS_NOTE_LIMIT)) },
                textStyle = TextStyle(fontFamily = Handwritten, fontSize = SmallSize, color = colors.ink),
                cursorBrush = SolidColor(colors.ink),
                modifier = Modifier.fillMaxWidth(),
                decorationBox = { inner ->
                    if (startedAsNote.isEmpty()) {
                        HandText(stringResource(R.string.other_start_hint), size = SmallSize, color = colors.mute)
                    }
                    inner()
                },
            )
        }
    }
}

@Composable
fun MoreContainersScreen(
    onYes: () -> Unit,
    onNotNow: () -> Unit,
) {
    JournalScaffold {
        SetupHead(stringResource(R.string.garden_kicker))
        HandText(stringResource(R.string.need_another_container), size = TitleSize)
        Spacer(Modifier.height(8.dp))
        HandText(stringResource(R.string.need_another_container_hint), size = SmallSize, color = journalColors().mute)
        Spacer(Modifier.height(16.dp))
        CircledButton(stringResource(R.string.yes), onClick = onYes)
        Spacer(Modifier.height(8.dp))
        CircledButton(stringResource(R.string.not_now), onClick = onNotNow)
    }
}
