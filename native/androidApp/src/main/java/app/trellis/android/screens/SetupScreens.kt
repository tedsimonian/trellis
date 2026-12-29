package app.trellis.android.screens

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.unit.dp
import app.trellis.GardenPlace
import app.trellis.android.R
import app.trellis.android.garden.GreenhouseKind
import app.trellis.android.garden.OutdoorPlace
import app.trellis.android.garden.SpaceKind
import app.trellis.android.journal.CircledButton
import app.trellis.android.journal.HandText
import app.trellis.android.journal.Handwritten
import app.trellis.android.journal.JournalScaffold
import app.trellis.android.journal.SmallPlantLoader
import app.trellis.android.journal.SmallSize
import app.trellis.android.journal.TitleSize
import app.trellis.android.journal.UnderlinedLink
import app.trellis.android.journal.journalColors

@Composable
fun LocationAskScreen(
    place: GardenPlace?,
    onPhoneLocation: () -> Unit,
    onBack: () -> Unit,
    onNext: () -> Unit,
) {
    JournalScaffold(
        bottom = {
            SetupNav(onBack, onNext)
        },
    ) {
        SetupHead(stringResource(R.string.garden_kicker))
        HandText(stringResource(R.string.where_is_the_garden), size = TitleSize)
        Spacer(Modifier.height(10.dp))
        HandText(stringResource(R.string.location_needs_place), color = journalColors().mute)
        Spacer(Modifier.height(18.dp))
        CircledButton(stringResource(R.string.use_phone_location), onClick = onPhoneLocation)
        if (place != null) {
            Spacer(Modifier.height(12.dp))
            HandText(place.label)
        }
    }
}

@Composable
fun LocationTypedScreen(
    typed: String,
    matches: List<GardenPlace>,
    chosen: GardenPlace?,
    onTyped: (String) -> Unit,
    onChoose: (GardenPlace) -> Unit,
    onBack: () -> Unit,
    onNext: () -> Unit,
) {
    val colors = journalColors()
    JournalScaffold(
        bottom = {
            SetupNav(onBack, onNext)
        },
    ) {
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
                    label = place.label,
                    selected = chosen?.label == place.label,
                    onClick = { onChoose(place) },
                    modifier = Modifier.padding(vertical = 4.dp),
                )
            }
        }
    }
}

@Composable
fun SpaceKindScreen(
    chosen: SpaceKind?,
    onChoose: (SpaceKind) -> Unit,
    onBack: () -> Unit,
    onNext: () -> Unit,
) {
    JournalScaffold(
        bottom = {
            SetupNav(onBack, onNext)
        },
    ) {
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
    JournalScaffold(
        bottom = {
            SetupNav(onBack, onNext)
        },
    ) {
        SetupHead(stringResource(R.string.outdoors))
        HandText(stringResource(R.string.where_outdoors), size = TitleSize)
        HandText(stringResource(R.string.outdoors_hint), color = journalColors().mute)
        Spacer(Modifier.height(12.dp))
        ChoiceColumn(labels.mapIndexed { index, label -> label to (chosen == OutdoorPlace.entries[index]) }) { index ->
            onChoose(OutdoorPlace.entries[index])
        }
    }
}

@Composable
fun GreenhouseScreen(
    chosen: GreenhouseKind?,
    onChoose: (GreenhouseKind) -> Unit,
    onBack: () -> Unit,
    onNext: () -> Unit,
) {
    val labels =
        listOf(
            stringResource(R.string.glass_house),
            stringResource(R.string.lean_to),
            stringResource(R.string.polytunnel),
        )
    JournalScaffold(
        bottom = {
            SetupNav(onBack, onNext)
        },
    ) {
        SetupHead(stringResource(R.string.greenhouse))
        HandText(stringResource(R.string.where_greenhouse), size = TitleSize)
        HandText(stringResource(R.string.greenhouse_hint), color = journalColors().mute)
        Spacer(Modifier.height(12.dp))
        ChoiceColumn(labels.mapIndexed { index, label -> label to (chosen == GreenhouseKind.entries[index]) }) { index ->
            onChoose(GreenhouseKind.entries[index])
        }
    }
}

@Composable
fun PlantsScreen(
    plants: List<String>,
    kicker: String,
    onAdd: () -> Unit,
    onRemove: (String) -> Unit,
    onBack: () -> Unit,
    onNext: () -> Unit,
) {
    var pendingPlant by remember { mutableStateOf<String?>(null) }
    JournalScaffold(
        bottom = {
            SetupNav(onBack, onNext)
        },
    ) {
        SetupHead(kicker)
        HandText(stringResource(R.string.what_will_grow), size = TitleSize)
        Spacer(Modifier.height(12.dp))
        plants.forEach { plant ->
            HandText(
                "✓  $plant",
                modifier = Modifier.clickable { pendingPlant = plant },
            )
        }
        Spacer(Modifier.height(12.dp))
        UnderlinedLink(stringResource(R.string.add_a_plant), onClick = onAdd)
        if (plants.size >= app.trellis.FREE_PLANT_LIMIT) {
            HandText(stringResource(R.string.plant_limit), color = journalColors().mute)
        }
        pendingPlant?.let { name ->
            Spacer(Modifier.height(16.dp))
            ConfirmAsk(
                ask = stringResource(R.string.remove_plant_ask, name),
                keep = stringResource(R.string.keep_plant),
                act = stringResource(R.string.remove_plant),
                onKeep = { pendingPlant = null },
                onAct = {
                    onRemove(name)
                    pendingPlant = null
                },
            )
        }
    }
}

@Composable
fun PlantsAddScreen(
    line: String,
    kicker: String,
    chosen: List<String>,
    recommended: List<String>,
    loading: Boolean,
    loadFailed: Boolean,
    onPick: (String) -> Unit,
    onCatalogue: () -> Unit,
    onRetry: () -> Unit,
    onBack: () -> Unit,
    onNext: () -> Unit,
) {
    JournalScaffold(
        bottom = {
            SetupNav(onBack, onNext)
        },
    ) {
        SetupHead(kicker)
        HandText(stringResource(R.string.plants_for_this_place), size = TitleSize)
        HandText(line, color = journalColors().mute)
        Spacer(Modifier.height(12.dp))
        when {
            loading -> {
                SmallPlantLoader()
            }

            loadFailed -> {
                CatalogueLoadFailed(onRetry)
            }

            else -> {
                recommended.forEach { plant ->
                    CircledButton(
                        label = plant,
                        selected = chosen.contains(plant),
                        onClick = { onPick(plant) },
                        modifier = Modifier.padding(bottom = 4.dp),
                    )
                }
            }
        }
        if (!loadFailed) {
            UnderlinedLink(stringResource(R.string.pick_another_plant), onClick = onCatalogue)
        }
    }
}

@Composable
fun CatalogueScreen(
    typed: String,
    matches: List<String>,
    loading: Boolean,
    loadFailed: Boolean,
    onTyped: (String) -> Unit,
    onPick: (String) -> Unit,
    onRetry: () -> Unit,
    onBack: () -> Unit,
    onNext: () -> Unit,
) {
    val colors = journalColors()
    JournalScaffold(
        bottom = {
            SetupNav(onBack, onNext)
        },
    ) {
        SetupHead(stringResource(R.string.catalogue_kicker))
        HandText(stringResource(R.string.name_a_plant), size = TitleSize)
        Spacer(Modifier.height(12.dp))
        when {
            loading -> {
                SmallPlantLoader()
            }

            loadFailed -> {
                CatalogueLoadFailed(onRetry)
            }

            else -> {
                BasicTextField(
                    value = typed,
                    onValueChange = onTyped,
                    textStyle = TextStyle(fontFamily = Handwritten, fontSize = TitleSize, color = colors.ink),
                    cursorBrush = SolidColor(colors.ink),
                    modifier = Modifier.fillMaxWidth(),
                )
                Spacer(Modifier.height(12.dp))
                val shown = if (typed.isBlank()) emptyList() else matches
                if (typed.isNotBlank() && shown.isEmpty()) {
                    HandText(stringResource(R.string.no_plant_matches))
                }
                shown.forEach { plant ->
                    HandText("–  $plant", modifier = Modifier.padding(vertical = 2.dp))
                    CircledButton(plant, onClick = { onPick(plant) })
                }
            }
        }
    }
}

@Composable
private fun CatalogueLoadFailed(onRetry: () -> Unit) {
    HandText(stringResource(R.string.could_not_load_plants))
    Spacer(Modifier.height(8.dp))
    UnderlinedLink(stringResource(R.string.try_again), onClick = onRetry)
}
