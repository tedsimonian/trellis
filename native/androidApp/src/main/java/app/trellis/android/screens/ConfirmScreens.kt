package app.trellis.android.screens

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.unit.dp
import app.trellis.ContainerSpot
import app.trellis.SetupDraft
import app.trellis.UnsavedGarden
import app.trellis.android.R
import app.trellis.android.garden.PhoneBook
import app.trellis.android.garden.phoneGarden
import app.trellis.android.journal.BodySize
import app.trellis.android.journal.CircledButton
import app.trellis.android.journal.HandText
import app.trellis.android.journal.Handwritten
import app.trellis.android.journal.HoldCircledButton
import app.trellis.android.journal.JournalScaffold
import app.trellis.android.journal.StickyNote
import app.trellis.android.journal.TitleSize
import app.trellis.android.journal.UnderlinedLink
import app.trellis.android.journal.journalColors
import app.trellis.canAddPlant
import app.trellis.canAddSpace
import app.trellis.unsavedGardenIn

private const val AGREE_PHRASE = "I agree"

@Composable
fun GardenBookScreen(
    book: PhoneBook,
    onRemovePlant: (String) -> Unit,
    onChooseAgain: (String) -> Unit,
    onFinishContainer: (ContainerSpot) -> Unit,
    onAddPlant: () -> Unit,
    onAddContainer: () -> Unit,
    onAddSpace: () -> Unit,
    onDeleteGarden: () -> Unit,
    onBack: () -> Unit,
) {
    var pendingPlant by remember { mutableStateOf<String?>(null) }
    var pendingGarden by remember { mutableStateOf(false) }
    val drafts = book.extraSetups + book.setup
    JournalScaffold {
        SetupHead(stringResource(R.string.garden_kicker))
        HandText(stringResource(R.string.this_garden), size = TitleSize)
        Spacer(Modifier.height(14.dp))
        drafts.forEach { draft -> GardenSpaceLines(draft, onRemovePlant = { pendingPlant = it }) }
        UnsavedLines(unsavedGardenIn(book.phoneGarden()), onChooseAgain, onFinishContainer)
        Spacer(Modifier.height(12.dp))
        UnderlinedLink(stringResource(R.string.add_a_plant), onClick = onAddPlant)
        Spacer(Modifier.height(8.dp))
        UnderlinedLink(stringResource(R.string.add_a_container), onClick = onAddContainer)
        Spacer(Modifier.height(8.dp))
        if (canAddSpace(drafts)) {
            UnderlinedLink(stringResource(R.string.add_a_space), onClick = onAddSpace)
        }
        if (!canAddPlant(drafts)) {
            HandText(stringResource(R.string.plant_limit), color = journalColors().mute)
        }
        if (!canAddSpace(drafts)) {
            HandText(stringResource(R.string.one_space_only), color = journalColors().mute)
        }
        Spacer(Modifier.height(12.dp))
        UnderlinedLink(stringResource(R.string.delete_garden)) { pendingGarden = true }
        Spacer(Modifier.height(24.dp))
        CircledButton(stringResource(R.string.back), onClick = onBack)
        pendingPlant?.let { name ->
            Spacer(Modifier.height(16.dp))
            ConfirmAsk(
                ask = stringResource(R.string.remove_plant_ask, name),
                keep = stringResource(R.string.keep_plant),
                act = stringResource(R.string.remove_plant),
                onKeep = { pendingPlant = null },
                onAct = {
                    onRemovePlant(name)
                    pendingPlant = null
                },
            )
        }
        if (pendingGarden) {
            Spacer(Modifier.height(16.dp))
            ConfirmAsk(
                ask = stringResource(R.string.delete_garden_ask),
                keep = stringResource(R.string.keep_garden),
                act = stringResource(R.string.delete_garden),
                onKeep = { pendingGarden = false },
                onAct = onDeleteGarden,
            )
        }
    }
}

@Composable
private fun UnsavedLines(
    unsaved: UnsavedGarden,
    onChooseAgain: (String) -> Unit,
    onFinishContainer: (ContainerSpot) -> Unit,
) {
    unsaved.plantsToChooseAgain.forEach { name ->
        HandText(stringResource(R.string.plant_not_listed, name), color = journalColors().mute)
        UnderlinedLink(stringResource(R.string.choose_plant_again, name)) { onChooseAgain(name) }
        Spacer(Modifier.height(10.dp))
    }
    unsaved.containerToFinish?.let { spot ->
        HandText(stringResource(R.string.container_unfinished), color = journalColors().mute)
        UnderlinedLink(stringResource(R.string.finish_container)) { onFinishContainer(spot) }
        Spacer(Modifier.height(10.dp))
    }
    if (unsaved.waitsOnThisPhone) {
        HandText(stringResource(R.string.garden_waits_here), color = journalColors().mute)
    }
}

@Composable
private fun GardenSpaceLines(
    draft: SetupDraft,
    onRemovePlant: (String) -> Unit,
) {
    HandText(spaceLine(draft))
    draft.containers().forEachIndexed { index, _ ->
        HandText(containerLineAt(draft, index), color = journalColors().mute)
        draft.plants.filter { it.containerIndex == index }.forEach { plant ->
            UnderlinedLink(plant.name) { onRemovePlant(plant.name) }
            Spacer(Modifier.height(6.dp))
        }
    }
    Spacer(Modifier.height(10.dp))
}

@Composable
private fun containerLineAt(
    draft: SetupDraft,
    index: Int,
): String {
    val container = draft.containers().getOrNull(index) ?: return ""
    return containerLine(draft.copy(container = container))
}

@Composable
fun DeleteAccountScreen(
    onDelete: () -> Unit,
    onBack: () -> Unit,
) {
    var typed by remember { mutableStateOf("") }
    val agreed = typed.trim() == AGREE_PHRASE
    val colors = journalColors()
    JournalScaffold {
        SetupHead(stringResource(R.string.this_book))
        HandText(stringResource(R.string.are_you_sure), size = TitleSize)
        Spacer(Modifier.height(12.dp))
        HandText(stringResource(R.string.delete_account), color = colors.mute)
        Spacer(Modifier.height(16.dp))
        HandText(stringResource(R.string.type_i_agree), size = BodySize)
        Spacer(Modifier.height(8.dp))
        BasicTextField(
            value = typed,
            onValueChange = { typed = it },
            textStyle = TextStyle(fontFamily = Handwritten, fontSize = BodySize, color = colors.ink),
            cursorBrush = SolidColor(colors.ink),
            modifier = Modifier.fillMaxWidth(),
        )
        Canvas(modifier = Modifier.fillMaxWidth().height(8.dp)) {
            drawLine(
                color = colors.ink,
                start = Offset(0f, 0f),
                end = Offset(size.width, 0f),
                strokeWidth = 1.6.dp.toPx(),
            )
        }
        Spacer(Modifier.height(20.dp))
        HoldCircledButton(
            label = stringResource(R.string.hold_to_delete),
            enabled = agreed,
            onHeld = onDelete,
        )
        Spacer(Modifier.height(12.dp))
        CircledButton(stringResource(R.string.keep_account), onClick = onBack)
    }
}

@Composable
fun ConfirmAsk(
    ask: String,
    keep: String,
    act: String,
    onKeep: () -> Unit,
    onAct: () -> Unit,
) {
    StickyNote {
        HandText(stringResource(R.string.are_you_sure), size = TitleSize)
        HandText(ask)
        CircledButton(act, onClick = onAct)
        CircledButton(keep, onClick = onKeep)
    }
}
