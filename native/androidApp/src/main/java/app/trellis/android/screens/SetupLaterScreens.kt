package app.trellis.android.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import app.trellis.DraftContainer
import app.trellis.LengthUnit
import app.trellis.SetupDraft
import app.trellis.android.R
import app.trellis.android.garden.MATERIAL_CEMENT
import app.trellis.android.garden.MATERIAL_CLAY
import app.trellis.android.garden.MATERIAL_PLASTIC
import app.trellis.android.garden.MATERIAL_TERRACOTTA
import app.trellis.android.garden.PLACE_GROUND
import app.trellis.android.garden.PLACE_PALLET
import app.trellis.android.garden.PLACE_RAISED
import app.trellis.android.garden.PhoneBook
import app.trellis.android.garden.SHAPE_LONG
import app.trellis.android.garden.SHAPE_ROUND
import app.trellis.android.garden.SHAPE_SQUARE
import app.trellis.android.garden.SpaceKind
import app.trellis.android.garden.TimeChoice
import app.trellis.android.garden.emptyContainer
import app.trellis.android.garden.greenhouseKindOf
import app.trellis.android.garden.outdoorPlaceOf
import app.trellis.android.garden.spaceKindOf
import app.trellis.android.journal.CircledButton
import app.trellis.android.journal.HandText
import app.trellis.android.journal.Handwritten
import app.trellis.android.journal.JournalScaffold
import app.trellis.android.journal.SmallSize
import app.trellis.android.journal.TitleSize
import app.trellis.android.journal.UnderlinedLink
import app.trellis.android.journal.journalColors

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun ContainerScreen(
    draft: SetupDraft,
    lengthUnit: LengthUnit,
    measurementsOpen: Boolean,
    onContainer: (DraftContainer) -> Unit,
    onMeasurements: () -> Unit,
    onBack: () -> Unit,
    onNext: () -> Unit,
) {
    val container = draft.container ?: emptyContainer()
    val colors = journalColors()
    val unit = if (lengthUnit == LengthUnit.Centimetres) stringResource(R.string.cm_short) else stringResource(R.string.in_short)
    JournalScaffold(
        bottom = {
            SetupNav(onBack, onNext)
        },
    ) {
        SetupHead(spaceKicker(draft))
        HandText(stringResource(R.string.what_holds_the_plants), size = TitleSize)
        HandText(stringResource(R.string.one_container_optional_name), color = colors.mute)
        Spacer(Modifier.height(12.dp))
        BasicTextField(
            value = container.name.orEmpty(),
            onValueChange = { onContainer(container.copy(name = it.ifBlank { null })) },
            textStyle = TextStyle(fontFamily = Handwritten, fontSize = SmallSize, color = colors.ink),
            cursorBrush = SolidColor(colors.ink),
            modifier = Modifier.fillMaxWidth(),
            decorationBox = { inner ->
                if (container.name.isNullOrEmpty()) {
                    HandText(stringResource(R.string.container_name_hint), size = SmallSize, color = colors.mute)
                }
                inner()
            },
        )
        Spacer(Modifier.height(16.dp))
        HandText(stringResource(R.string.shape), size = SmallSize, color = colors.mute)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            CircledButton(stringResource(R.string.round), selected = container.shape == SHAPE_ROUND) {
                onContainer(container.copy(shape = SHAPE_ROUND))
            }
            CircledButton(stringResource(R.string.long_shape), selected = container.shape == SHAPE_LONG) {
                onContainer(container.copy(shape = SHAPE_LONG))
            }
            CircledButton(stringResource(R.string.square), selected = container.shape == SHAPE_SQUARE) {
                onContainer(container.copy(shape = SHAPE_SQUARE))
            }
        }
        Spacer(Modifier.height(14.dp))
        HandText(stringResource(R.string.material), size = SmallSize, color = colors.mute)
        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            CircledButton(stringResource(R.string.plastic), selected = container.material == MATERIAL_PLASTIC) {
                onContainer(container.copy(material = MATERIAL_PLASTIC))
            }
            CircledButton(stringResource(R.string.clay), selected = container.material == MATERIAL_CLAY) {
                onContainer(container.copy(material = MATERIAL_CLAY))
            }
            CircledButton(stringResource(R.string.terracotta), selected = container.material == MATERIAL_TERRACOTTA) {
                onContainer(container.copy(material = MATERIAL_TERRACOTTA))
            }
            CircledButton(stringResource(R.string.cement), selected = container.material == MATERIAL_CEMENT) {
                onContainer(container.copy(material = MATERIAL_CEMENT))
            }
        }
        Spacer(Modifier.height(14.dp))
        HandText(stringResource(R.string.place), size = SmallSize, color = colors.mute)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            CircledButton(stringResource(R.string.raised_bed), selected = container.place == PLACE_RAISED) {
                onContainer(container.copy(place = PLACE_RAISED))
            }
            CircledButton(stringResource(R.string.pallet_bed), selected = container.place == PLACE_PALLET) {
                onContainer(container.copy(place = PLACE_PALLET))
            }
        }
        CircledButton(stringResource(R.string.in_the_ground), selected = container.place == PLACE_GROUND) {
            onContainer(container.copy(place = PLACE_GROUND))
        }
        Spacer(Modifier.height(12.dp))
        if (!measurementsOpen) {
            UnderlinedLink(stringResource(R.string.add_measurements), onClick = onMeasurements)
        } else {
            MeasureRow(stringResource(R.string.width), container.width?.toInt(), unit) { value ->
                onContainer(container.copy(width = value?.toDouble(), widthUnit = unit))
            }
            MeasureRow(stringResource(R.string.height), container.height?.toInt(), unit) { value ->
                onContainer(container.copy(height = value?.toDouble(), heightUnit = unit))
            }
        }
        Spacer(Modifier.height(16.dp))
        HandText("¹ ${stringResource(R.string.pallet_footnote)}", size = SmallSize, color = colors.mute)
    }
}

@Composable
private fun MeasureRow(
    label: String,
    value: Int?,
    unit: String,
    onValue: (Int?) -> Unit,
) {
    val colors = journalColors()
    Row(
        modifier = Modifier.fillMaxWidth().padding(vertical = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        HandText(label, modifier = Modifier.width(72.dp))
        CircledButton("–", onClick = { onValue(((value ?: 0) - 1).coerceAtLeast(1)) })
        androidx.compose.foundation.layout.Box(modifier = Modifier.width(56.dp)) {
            BasicTextField(
                value = value?.toString().orEmpty(),
                onValueChange = { typed -> onValue(typed.toIntOrNull()) },
                textStyle = TextStyle(fontFamily = Handwritten, fontSize = TitleSize, color = colors.ink),
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                cursorBrush = SolidColor(colors.ink),
            )
        }
        CircledButton("+", onClick = { onValue((value ?: 0) + 1) })
        HandText(unit)
    }
}

@Composable
fun SpacesScreen(
    drafts: List<SetupDraft>,
    onAddSpace: () -> Unit,
    onBack: () -> Unit,
    onNext: () -> Unit,
) {
    val title =
        when (drafts.size) {
            1 -> stringResource(R.string.spaces_title_one)
            2 -> stringResource(R.string.spaces_title_two)
            else -> stringResource(R.string.spaces_title_many, drafts.size)
        }
    JournalScaffold(
        bottom = {
            SetupNav(onBack, onNext)
        },
    ) {
        SetupHead(stringResource(R.string.garden_kicker))
        HandText(title, size = TitleSize)
        Spacer(Modifier.height(12.dp))
        drafts.forEach { draft ->
            HandText(spaceLine(draft))
            HandText(containerLine(draft), color = journalColors().mute)
            HandText(draft.plants.joinToString(", ") { it.name }, color = journalColors().mute)
            Spacer(Modifier.height(10.dp))
        }
        if (drafts.size < app.trellis.FREE_SPACE_LIMIT) {
            CircledButton(stringResource(R.string.add_a_space), onClick = onAddSpace)
        }
        if (drafts.size >= app.trellis.FREE_SPACE_LIMIT) {
            HandText(stringResource(R.string.one_space_only), color = journalColors().mute)
        }
    }
}

@Composable
fun TimeScreen(
    amount: Int?,
    choice: TimeChoice,
    onAmount: (Int) -> Unit,
    onChoice: (TimeChoice) -> Unit,
    onBack: () -> Unit,
    onNext: () -> Unit,
) {
    val shown = amount
    JournalScaffold(
        bottom = {
            SetupNav(onBack, onNext)
        },
    ) {
        SetupHead(stringResource(R.string.time_kicker))
        Column(
            modifier = Modifier.fillMaxWidth(),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            HandText(stringResource(R.string.how_much_time), size = TitleSize)
            Spacer(Modifier.height(24.dp))
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(18.dp)) {
                HandText("–", size = TitleSize)
                HandText(shown?.toString() ?: "–", size = TitleSize)
                HandText("+", size = TitleSize)
            }
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                CircledButton("–") { onAmount(((shown ?: 1) - 1).coerceAtLeast(1)) }
                CircledButton("+") { onAmount((shown ?: 0) + 1) }
            }
            Spacer(Modifier.height(12.dp))
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                CircledButton("‹", onClick = {
                    val previous = TimeChoice.entries[(choice.ordinal + TimeChoice.entries.size - 1) % TimeChoice.entries.size]
                    onChoice(previous)
                })
                HandText(periodLabel(choice), size = TitleSize)
                CircledButton("›", onClick = {
                    val next = TimeChoice.entries[(choice.ordinal + 1) % TimeChoice.entries.size]
                    onChoice(next)
                })
            }
        }
    }
}

@Composable
fun ReviewScreen(
    book: PhoneBook,
    onBack: () -> Unit,
    onYes: () -> Unit,
) {
    JournalScaffold(
        bottom = {
            SetupNav(onBack, onYes, nextLabel = stringResource(R.string.yes))
        },
    ) {
        SetupHead(stringResource(R.string.garden_kicker))
        HandText(stringResource(R.string.is_this_correct), size = TitleSize)
        Spacer(Modifier.height(12.dp))
        book.setup.location?.let { HandText(it.label) }
        (book.extraSetups + book.setup).forEach { draft ->
            HandText(spaceLine(draft))
            HandText(draft.plants.joinToString(", ") { it.name })
            HandText(containerLine(draft))
        }
        book.setup.timeAmount?.let { amount ->
            HandText("$amount ${periodLabel(book.timeChoice)}")
        }
    }
}

@Composable
fun spaceKicker(draft: SetupDraft): String =
    when (spaceKindOf(draft.exposure)) {
        SpaceKind.Outdoors -> {
            when (outdoorPlaceOf(draft.outdoorsPlace)) {
                app.trellis.android.garden.OutdoorPlace.Backyard -> stringResource(R.string.backyard)
                app.trellis.android.garden.OutdoorPlace.FrontYard -> stringResource(R.string.front_yard)
                app.trellis.android.garden.OutdoorPlace.Porch -> stringResource(R.string.porch)
                app.trellis.android.garden.OutdoorPlace.Balcony -> stringResource(R.string.balcony)
                app.trellis.android.garden.OutdoorPlace.Rooftop -> stringResource(R.string.rooftop)
                app.trellis.android.garden.OutdoorPlace.AnotherOpenPlace -> stringResource(R.string.another_open_place)
                null -> stringResource(R.string.outdoors)
            }
        }

        SpaceKind.Indoors -> {
            stringResource(R.string.indoors)
        }

        SpaceKind.Greenhouse -> {
            when (greenhouseKindOf(draft.greenhouseKind)) {
                app.trellis.android.garden.GreenhouseKind.GlassHouse -> stringResource(R.string.glass_house)
                app.trellis.android.garden.GreenhouseKind.LeanTo -> stringResource(R.string.lean_to)
                app.trellis.android.garden.GreenhouseKind.Polytunnel -> stringResource(R.string.polytunnel)
                null -> stringResource(R.string.greenhouse)
            }
        }

        null -> {
            stringResource(R.string.garden_kicker)
        }
    }

@Composable
fun spaceLine(draft: SetupDraft): String {
    val kind =
        when (spaceKindOf(draft.exposure)) {
            SpaceKind.Outdoors -> stringResource(R.string.outdoors)
            SpaceKind.Indoors -> stringResource(R.string.indoors)
            SpaceKind.Greenhouse -> stringResource(R.string.greenhouse)
            null -> ""
        }
    val detail = spaceKicker(draft)
    return if (detail == kind) kind else "$kind · $detail"
}

@Composable
fun containerLine(draft: SetupDraft): String {
    val container = draft.container ?: return ""
    val size =
        if (container.width != null && container.height != null) {
            "${container.width?.toInt()} × ${container.height?.toInt()}"
        } else {
            stringResource(R.string.size_unknown)
        }
    val name = container.name ?: listOfNotNull(container.shape, container.material).joinToString(" ")
    return "$name, $size"
}

@Composable
fun periodLabel(choice: TimeChoice): String =
    when (choice) {
        TimeChoice.MinutesADay -> stringResource(R.string.minutes_a_day)
        TimeChoice.HoursADay -> stringResource(R.string.hours_a_day)
        TimeChoice.MinutesAWeek -> stringResource(R.string.minutes_a_week)
        TimeChoice.OnceAWeek -> stringResource(R.string.once_a_week)
    }
