package app.trellis.android.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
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
import app.trellis.android.garden.CATALOGUE_PLANTS
import app.trellis.android.garden.ContainerMaterial
import app.trellis.android.garden.ContainerPlace
import app.trellis.android.garden.ContainerShape
import app.trellis.android.garden.GardenBook
import app.trellis.android.garden.GardenSpace
import app.trellis.android.garden.GreenhousePlace
import app.trellis.android.garden.LengthUnit
import app.trellis.android.garden.OutdoorPlace
import app.trellis.android.garden.Place
import app.trellis.android.garden.RECOMMENDED_PLANTS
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
fun LocationAskScreen(
    onPhoneLocation: () -> Unit,
    onBack: () -> Unit,
    onNext: () -> Unit,
) {
    JournalScaffold {
        SetupHead(stringResource(R.string.garden_kicker))
        HandText(stringResource(R.string.where_is_the_garden), size = TitleSize)
        Spacer(Modifier.height(10.dp))
        HandText(stringResource(R.string.location_needs_place), color = journalColors().mute)
        Spacer(Modifier.height(18.dp))
        CircledButton(stringResource(R.string.use_phone_location), onClick = onPhoneLocation)
        SetupNav(onBack, onNext)
    }
}

@Composable
fun LocationTypedScreen(
    typed: String,
    matches: List<Place>,
    chosen: Place?,
    onTyped: (String) -> Unit,
    onChoose: (Place) -> Unit,
    onBack: () -> Unit,
    onNext: () -> Unit,
) {
    val colors = journalColors()
    JournalScaffold {
        SetupHead(stringResource(R.string.garden_kicker))
        HandText(stringResource(R.string.location_title), size = TitleSize)
        Spacer(Modifier.height(16.dp))
        BasicTextField(
            value = typed,
            onValueChange = onTyped,
            textStyle = TextStyle(fontFamily = Handwritten, fontSize = TitleSize, color = colors.ink),
            cursorBrush = SolidColor(colors.ink),
            modifier = Modifier.fillMaxWidth(),
            decorationBox = { inner ->
                if (typed.isEmpty()) {
                    HandText(stringResource(R.string.location_placeholder), size = TitleSize, color = colors.mute)
                }
                inner()
            },
        )
        Spacer(Modifier.height(16.dp))
        if (typed.isNotBlank() && matches.isEmpty()) {
            HandText(stringResource(R.string.no_matching_place))
        } else if (matches.isNotEmpty()) {
            HandText(stringResource(R.string.matching_places), size = SmallSize, color = colors.mute)
            matches.forEach { place ->
                CircledButton(
                    label = place.line(),
                    selected = chosen?.line() == place.line(),
                    onClick = { onChoose(place) },
                    modifier = Modifier.padding(vertical = 4.dp),
                )
            }
        }
        SetupNav(onBack, onNext)
    }
}

@Composable
fun SpaceKindScreen(
    chosen: SpaceKind?,
    onChoose: (SpaceKind) -> Unit,
    onBack: () -> Unit,
    onNext: () -> Unit,
) {
    JournalScaffold {
        SetupHead(stringResource(R.string.garden_kicker))
        HandText(stringResource(R.string.what_is_this_space), size = TitleSize)
        Spacer(Modifier.height(8.dp))
        HandText(stringResource(R.string.space_start), color = journalColors().mute)
        Spacer(Modifier.height(12.dp))
        ChoiceColumn(
            listOf(
                stringResource(R.string.outdoors) to (chosen == SpaceKind.Outdoors),
                stringResource(R.string.indoors) to (chosen == SpaceKind.Indoors),
                stringResource(R.string.greenhouse) to (chosen == SpaceKind.Greenhouse),
            ),
        ) { index ->
            onChoose(SpaceKind.entries[index])
        }
        SetupNav(onBack, onNext)
    }
}

@Composable
fun OutdoorsScreen(
    chosen: OutdoorPlace?,
    onChoose: (OutdoorPlace) -> Unit,
    onBack: () -> Unit,
    onNext: () -> Unit,
) {
    val labels =
        listOf(
            stringResource(R.string.backyard),
            stringResource(R.string.front_yard),
            stringResource(R.string.porch),
            stringResource(R.string.balcony),
            stringResource(R.string.rooftop),
            stringResource(R.string.another_open_place),
        )
    JournalScaffold {
        SetupHead(stringResource(R.string.outdoors))
        HandText(stringResource(R.string.where_outdoors), size = TitleSize)
        HandText(stringResource(R.string.outdoors_hint), color = journalColors().mute)
        Spacer(Modifier.height(12.dp))
        ChoiceColumn(labels.mapIndexed { index, label -> label to (chosen == OutdoorPlace.entries[index]) }) { index ->
            onChoose(OutdoorPlace.entries[index])
        }
        SetupNav(onBack, onNext)
    }
}

@Composable
fun GreenhouseScreen(
    chosen: GreenhousePlace?,
    onChoose: (GreenhousePlace) -> Unit,
    onBack: () -> Unit,
    onNext: () -> Unit,
) {
    val labels =
        listOf(
            stringResource(R.string.glass_house),
            stringResource(R.string.lean_to),
            stringResource(R.string.polytunnel),
        )
    JournalScaffold {
        SetupHead(stringResource(R.string.greenhouse))
        HandText(stringResource(R.string.where_greenhouse), size = TitleSize)
        HandText(stringResource(R.string.greenhouse_hint), color = journalColors().mute)
        Spacer(Modifier.height(12.dp))
        ChoiceColumn(labels.mapIndexed { index, label -> label to (chosen == GreenhousePlace.entries[index]) }) { index ->
            onChoose(GreenhousePlace.entries[index])
        }
        SetupNav(onBack, onNext)
    }
}

@Composable
fun PlantsScreen(
    plants: List<String>,
    kicker: String,
    onAdd: () -> Unit,
    onBack: () -> Unit,
    onNext: () -> Unit,
) {
    JournalScaffold {
        SetupHead(kicker)
        HandText(stringResource(R.string.what_will_grow), size = TitleSize)
        Spacer(Modifier.height(12.dp))
        plants.forEachIndexed { index, plant ->
            val mark = if (index < plants.lastIndex) "✓" else "–"
            HandText("$mark  $plant")
        }
        Spacer(Modifier.height(12.dp))
        UnderlinedLink(stringResource(R.string.add_a_plant), onClick = onAdd)
        SetupNav(onBack, onNext)
    }
}

@Composable
fun PlantsAddScreen(
    line: String,
    kicker: String,
    chosen: List<String>,
    onPick: (String) -> Unit,
    onCatalogue: () -> Unit,
    onBack: () -> Unit,
    onNext: () -> Unit,
) {
    JournalScaffold {
        SetupHead(kicker)
        HandText(stringResource(R.string.plants_for_this_place), size = TitleSize)
        HandText(line, color = journalColors().mute)
        Spacer(Modifier.height(12.dp))
        RECOMMENDED_PLANTS.forEach { plant ->
            CircledButton(
                label = plant,
                selected = chosen.contains(plant),
                onClick = { onPick(plant) },
                modifier = Modifier.padding(bottom = 4.dp),
            )
        }
        UnderlinedLink(stringResource(R.string.pick_another_plant), onClick = onCatalogue)
        SetupNav(onBack, onNext)
    }
}

@Composable
fun CatalogueScreen(
    typed: String,
    matches: List<String>,
    onTyped: (String) -> Unit,
    onPick: (String) -> Unit,
    onBack: () -> Unit,
    onNext: () -> Unit,
) {
    val colors = journalColors()
    JournalScaffold {
        SetupHead(stringResource(R.string.catalogue_kicker))
        HandText(stringResource(R.string.name_a_plant), size = TitleSize)
        Spacer(Modifier.height(12.dp))
        BasicTextField(
            value = typed,
            onValueChange = onTyped,
            textStyle = TextStyle(fontFamily = Handwritten, fontSize = TitleSize, color = colors.ink),
            cursorBrush = SolidColor(colors.ink),
            modifier = Modifier.fillMaxWidth(),
        )
        Spacer(Modifier.height(12.dp))
        val shown = if (typed.isBlank()) emptyList() else matches.ifEmpty { CATALOGUE_PLANTS.filter { it.contains(typed, true) } }
        shown.forEach { plant ->
            HandText("–  $plant", modifier = Modifier.padding(vertical = 2.dp))
            CircledButton(plant, onClick = { onPick(plant) })
        }
        SetupNav(onBack, onNext)
    }
}
