package app.trellis.android.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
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
import app.trellis.android.R
import app.trellis.android.garden.ContainerMaterial
import app.trellis.android.garden.ContainerPlace
import app.trellis.android.garden.ContainerShape
import app.trellis.android.garden.GardenBook
import app.trellis.android.garden.GardenSpace
import app.trellis.android.garden.GreenhousePlace
import app.trellis.android.garden.LengthUnit
import app.trellis.android.garden.OutdoorPlace
import app.trellis.android.garden.SpaceKind
import app.trellis.android.garden.TimePeriod
import app.trellis.android.journal.CircledButton
import app.trellis.android.journal.HandText
import app.trellis.android.journal.Handwritten
import app.trellis.android.journal.JournalScaffold
import app.trellis.android.journal.SmallSize
import app.trellis.android.journal.TitleSize
import app.trellis.android.journal.UnderlinedLink
import app.trellis.android.journal.journalColors

@Composable
fun ContainerScreen(
    space: GardenSpace,
    lengthUnit: LengthUnit,
    onSpace: (GardenSpace) -> Unit,
    onBack: () -> Unit,
    onNext: () -> Unit,
) {
    val container = space.container
    val colors = journalColors()
    val unit = if (lengthUnit == LengthUnit.Centimetres) stringResource(R.string.cm_short) else stringResource(R.string.in_short)
    JournalScaffold {
        SetupHead(spaceKicker(space))
        HandText(stringResource(R.string.what_holds_the_plants), size = TitleSize)
        HandText(stringResource(R.string.one_container_optional_name), color = colors.mute)
        Spacer(Modifier.height(12.dp))
        BasicTextField(
            value = container.name,
            onValueChange = { onSpace(space.copy(container = container.copy(name = it))) },
            textStyle = TextStyle(fontFamily = Handwritten, fontSize = SmallSize, color = colors.ink),
            cursorBrush = SolidColor(colors.ink),
            modifier = Modifier.fillMaxWidth(),
            decorationBox = { inner ->
                if (container.name.isEmpty()) {
                    HandText(stringResource(R.string.container_name_hint), size = SmallSize, color = colors.mute)
                }
                inner()
            },
        )
        Spacer(Modifier.height(16.dp))
        HandText(stringResource(R.string.shape), size = SmallSize, color = colors.mute)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            CircledButton(stringResource(R.string.round), selected = container.shape == ContainerShape.Round) { onSpace(space.copy(container = container.copy(shape = ContainerShape.Round))) }
            CircledButton(stringResource(R.string.long_shape), selected = container.shape == ContainerShape.Long) { onSpace(space.copy(container = container.copy(shape = ContainerShape.Long))) }
            CircledButton(stringResource(R.string.square), selected = container.shape == ContainerShape.Square) { onSpace(space.copy(container = container.copy(shape = ContainerShape.Square))) }
        }
        Spacer(Modifier.height(14.dp))
        HandText(stringResource(R.string.material), size = SmallSize, color = colors.mute)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            CircledButton(stringResource(R.string.plastic), selected = container.material == ContainerMaterial.Plastic) { onSpace(space.copy(container = container.copy(material = ContainerMaterial.Plastic))) }
            CircledButton(stringResource(R.string.clay), selected = container.material == ContainerMaterial.Clay) { onSpace(space.copy(container = container.copy(material = ContainerMaterial.Clay))) }
            CircledButton(stringResource(R.string.terracotta), selected = container.material == ContainerMaterial.Terracotta) { onSpace(space.copy(container = container.copy(material = ContainerMaterial.Terracotta))) }
        }
        CircledButton(stringResource(R.string.cement), selected = container.material == ContainerMaterial.Cement) { onSpace(space.copy(container = container.copy(material = ContainerMaterial.Cement))) }
        Spacer(Modifier.height(14.dp))
        HandText(stringResource(R.string.place), size = SmallSize, color = colors.mute)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            CircledButton(stringResource(R.string.raised_bed), selected = container.place == ContainerPlace.RaisedBed) { onSpace(space.copy(container = container.copy(place = ContainerPlace.RaisedBed))) }
            CircledButton(stringResource(R.string.pallet_bed), selected = container.place == ContainerPlace.PalletBed) { onSpace(space.copy(container = container.copy(place = ContainerPlace.PalletBed))) }
        }
        CircledButton(stringResource(R.string.in_the_ground), selected = container.place == ContainerPlace.InTheGround) { onSpace(space.copy(container = container.copy(place = ContainerPlace.InTheGround))) }
        Spacer(Modifier.height(12.dp))
        if (!container.measurementsOpen) {
            UnderlinedLink(stringResource(R.string.add_measurements)) {
                onSpace(space.copy(container = container.copy(measurementsOpen = true)))
            }
        } else {
            MeasureRow(stringResource(R.string.width), container.width, unit) { value ->
                onSpace(space.copy(container = container.copy(width = value)))
            }
            MeasureRow(stringResource(R.string.height), container.height, unit) { value ->
                onSpace(space.copy(container = container.copy(height = value)))
            }
        }
        Spacer(Modifier.height(16.dp))
        HandText("¹ ${stringResource(R.string.pallet_footnote)}", size = SmallSize, color = colors.mute)
        SetupNav(onBack, onNext)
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
    spaces: List<GardenSpace>,
    onAddSpace: () -> Unit,
    onBack: () -> Unit,
    onNext: () -> Unit,
) {
    val title =
        when (spaces.size) {
            1 -> stringResource(R.string.spaces_title_one)
            2 -> stringResource(R.string.spaces_title_two)
            else -> stringResource(R.string.spaces_title_many, spaces.size)
        }
    JournalScaffold {
        SetupHead(stringResource(R.string.garden_kicker))
        HandText(title, size = TitleSize)
        Spacer(Modifier.height(12.dp))
        spaces.forEach { space ->
            HandText(spaceLine(space))
            HandText(containerLine(space), color = journalColors().mute)
            HandText(space.plants.joinToString(", "), color = journalColors().mute)
            Spacer(Modifier.height(10.dp))
        }
        CircledButton(stringResource(R.string.add_a_space), onClick = onAddSpace)
        SetupNav(onBack, onNext)
    }
}

@Composable
fun TimeScreen(
    amount: Int,
    period: TimePeriod,
    onAmount: (Int) -> Unit,
    onPeriod: (TimePeriod) -> Unit,
    onBack: () -> Unit,
    onNext: () -> Unit,
) {
    JournalScaffold {
        SetupHead(stringResource(R.string.time_kicker))
        Column(
            modifier = Modifier.fillMaxWidth(),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            HandText(stringResource(R.string.how_much_time), size = TitleSize)
            Spacer(Modifier.height(24.dp))
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(18.dp)) {
                HandText("–", size = TitleSize)
                HandText(amount.toString(), size = TitleSize)
                HandText("+", size = TitleSize)
            }
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                CircledButton("–") { onAmount((amount - 1).coerceAtLeast(1)) }
                CircledButton("+") { onAmount(amount + 1) }
            }
            Spacer(Modifier.height(12.dp))
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                CircledButton("‹", onClick = {
                    val previous = TimePeriod.entries[(period.ordinal + TimePeriod.entries.size - 1) % TimePeriod.entries.size]
                    onPeriod(previous)
                })
                HandText(periodLabel(period), size = TitleSize)
                CircledButton("›", onClick = {
                    val next = TimePeriod.entries[(period.ordinal + 1) % TimePeriod.entries.size]
                    onPeriod(next)
                })
            }
        }
        SetupNav(onBack, onNext)
    }
}

@Composable
fun ReviewScreen(
    book: GardenBook,
    onBack: () -> Unit,
    onYes: () -> Unit,
) {
    JournalScaffold {
        SetupHead(stringResource(R.string.garden_kicker))
        HandText(stringResource(R.string.is_this_correct), size = TitleSize)
        Spacer(Modifier.height(12.dp))
        book.place?.let { HandText(it.line()) }
        book.spaces.forEach { space ->
            HandText(spaceLine(space))
            HandText(space.plants.joinToString(", "))
            HandText(containerLine(space))
        }
        HandText("${book.timeAmount} ${periodLabel(book.timePeriod)}")
        SetupNav(onBack, onYes, nextLabel = stringResource(R.string.yes))
    }
}

@Composable
fun spaceKicker(space: GardenSpace): String =
    when (space.kind) {
        SpaceKind.Outdoors ->
            when (space.outdoorPlace) {
                OutdoorPlace.Backyard -> stringResource(R.string.backyard)
                OutdoorPlace.FrontYard -> stringResource(R.string.front_yard)
                OutdoorPlace.Porch -> stringResource(R.string.porch)
                OutdoorPlace.Balcony -> stringResource(R.string.balcony)
                OutdoorPlace.Rooftop -> stringResource(R.string.rooftop)
                OutdoorPlace.AnotherOpenPlace -> stringResource(R.string.another_open_place)
                null -> stringResource(R.string.outdoors)
            }
        SpaceKind.Indoors -> stringResource(R.string.indoors)
        SpaceKind.Greenhouse ->
            when (space.greenhousePlace) {
                GreenhousePlace.GlassHouse -> stringResource(R.string.glass_house)
                GreenhousePlace.LeanTo -> stringResource(R.string.lean_to)
                GreenhousePlace.Polytunnel -> stringResource(R.string.polytunnel)
                null -> stringResource(R.string.greenhouse)
            }
    }

@Composable
fun spaceLine(space: GardenSpace): String {
    val kind =
        when (space.kind) {
            SpaceKind.Outdoors -> stringResource(R.string.outdoors)
            SpaceKind.Indoors -> stringResource(R.string.indoors)
            SpaceKind.Greenhouse -> stringResource(R.string.greenhouse)
        }
    val detail = spaceKicker(space)
    return if (detail == kind) kind else "$kind · $detail"
}

@Composable
fun containerLine(space: GardenSpace): String {
    val container = space.container
    val shape =
        when (container.shape) {
            ContainerShape.Round -> stringResource(R.string.round)
            ContainerShape.Long -> stringResource(R.string.long_shape)
            ContainerShape.Square -> stringResource(R.string.square)
            null -> ""
        }
    val material =
        when (container.material) {
            ContainerMaterial.Plastic -> stringResource(R.string.plastic)
            ContainerMaterial.Clay -> stringResource(R.string.clay)
            ContainerMaterial.Terracotta -> stringResource(R.string.terracotta)
            ContainerMaterial.Cement -> stringResource(R.string.cement)
            null -> ""
        }
    val size =
        if (container.width != null && container.height != null) {
            "${container.width} × ${container.height}"
        } else {
            stringResource(R.string.size_unknown)
        }
    val name = container.name.ifBlank { "$shape $material".trim() }
    return "$name, $size"
}

@Composable
fun periodLabel(period: TimePeriod): String =
    when (period) {
        TimePeriod.MinutesADay -> stringResource(R.string.minutes_a_day)
        TimePeriod.HoursADay -> stringResource(R.string.hours_a_day)
        TimePeriod.MinutesAWeek -> stringResource(R.string.minutes_a_week)
        TimePeriod.OnceAWeek -> stringResource(R.string.once_a_week)
    }
