package app.trellis.android

import android.Manifest
import android.content.Context
import android.location.Address
import android.location.Geocoder
import android.location.LocationManager
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.os.Build
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalContext
import app.trellis.LiveServices
import app.trellis.android.garden.GardenBook
import app.trellis.android.garden.GardenDisk
import app.trellis.android.garden.GardenSpace
import app.trellis.android.garden.GardenStore
import app.trellis.android.garden.JournalThemeId
import app.trellis.android.garden.LengthUnit
import app.trellis.android.garden.LocalSignIn
import app.trellis.android.garden.OpenMeteoForecast
import app.trellis.android.garden.OpenMeteoPlaceLookup
import app.trellis.android.garden.Place
import app.trellis.android.garden.Routes
import app.trellis.android.garden.SampleTodayTasks
import app.trellis.android.garden.SignInOutcome
import app.trellis.android.garden.SpaceKind
import app.trellis.android.garden.TemperatureUnit
import app.trellis.android.garden.matchingCatalogue
import app.trellis.android.journal.LocalJournalColors
import app.trellis.android.journal.colorsFor
import app.trellis.android.screens.CatalogueScreen
import app.trellis.android.screens.ContainerScreen
import app.trellis.android.screens.CoverScreen
import app.trellis.android.screens.DiaryScreen
import app.trellis.android.screens.GreenhouseScreen
import app.trellis.android.screens.LoadingScreen
import app.trellis.android.screens.LocationAskScreen
import app.trellis.android.screens.LocationTypedScreen
import app.trellis.android.screens.NotificationsScreen
import app.trellis.android.screens.OutdoorsScreen
import app.trellis.android.screens.PastScreen
import app.trellis.android.screens.PlantsAddScreen
import app.trellis.android.screens.PlantsScreen
import app.trellis.android.screens.ReviewScreen
import app.trellis.android.screens.SettingsScreen
import app.trellis.android.screens.ShortWaitScreen
import app.trellis.android.screens.SpaceKindScreen
import app.trellis.android.screens.SpacesScreen
import app.trellis.android.screens.ThemesScreen
import app.trellis.android.screens.TimeScreen
import app.trellis.android.screens.TodayScreen
import app.trellis.android.screens.UnitsScreen
import app.trellis.android.screens.spaceKicker
import app.trellis.platformHttpCall
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.util.Locale
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

@Composable
fun TrellisApp(services: LiveServices) {
    val context = LocalContext.current
    val http = remember { platformHttpCall() }
    val store =
        remember {
            GardenStore(
                disk = GardenDisk(context),
                signIn = LocalSignIn(services.env),
                places = OpenMeteoPlaceLookup(http),
                forecast = OpenMeteoForecast(http),
                todayTasks = SampleTodayTasks(),
            )
        }
    var signInFailed by remember { mutableStateOf(false) }
    var typedPlace by remember { mutableStateOf("") }
    var placeMatches by remember { mutableStateOf<List<Place>>(emptyList()) }
    var catalogueTyped by remember { mutableStateOf("") }
    var shortWait by remember { mutableStateOf(false) }
    var loadingStage by remember { mutableIntStateOf(0) }
    val scope = rememberCoroutineScope()

    LaunchedEffect(Unit) {
        store.online = phoneOnline(context)
        if (store.book.setupComplete) {
            withContext(Dispatchers.IO) { store.refreshWeather() }
            store.online = phoneOnline(context)
        }
    }

    LaunchedEffect(typedPlace) {
        if (typedPlace.isBlank()) {
            placeMatches = emptyList()
            return@LaunchedEffect
        }
        delay(250)
        placeMatches = withContext(Dispatchers.IO) { store.searchPlaces(typedPlace) }
    }

    val locationPermission =
        rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
            if (!granted) {
                store.update { it.copy(locationDenied = true) }
                store.go(Routes.SETUP_LOCATION_TYPED)
            } else {
                scope.launch {
                    shortWait = true
                    val place = withContext(Dispatchers.IO) { readPhonePlace(context, store) }
                    shortWait = false
                    if (place != null) {
                        store.update { current -> current.copyPlace(place).copy(locationDenied = false) }
                    } else {
                        store.go(Routes.SETUP_LOCATION_TYPED)
                    }
                }
            }
        }

    val photoPicker =
        rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri ->
            if (uri != null) store.addPhoto(uri.toString())
        }

    val colors = colorsFor(store.book.theme, store.book.weather.kind)
    CompositionLocalProvider(LocalJournalColors provides colors) {
        if (shortWait) {
            ShortWaitScreen()
            return@CompositionLocalProvider
        }
        val book = store.book
        BackHandler(enabled = store.route != Routes.COVER && store.route != Routes.TODAY) {
            goBack(store)
        }
        when (store.route) {
            Routes.COVER ->
                CoverScreen(
                    failed = signInFailed,
                    onApple = {
                        val outcome = store.signInWithApple()
                        signInFailed = outcome == SignInOutcome.Failed
                    },
                    onGoogle = {
                        val outcome = store.signInWithGoogle()
                        signInFailed = outcome == SignInOutcome.Failed
                    },
                )
            Routes.SETUP_LOCATION ->
                LocationAskScreen(
                    onPhoneLocation = { locationPermission.launch(Manifest.permission.ACCESS_COARSE_LOCATION) },
                    onBack = { },
                    onNext = {
                        if (book.place != null) store.go(Routes.SETUP_SPACE) else store.go(Routes.SETUP_LOCATION_TYPED)
                    },
                )
            Routes.SETUP_LOCATION_TYPED ->
                LocationTypedScreen(
                    typed = typedPlace,
                    matches = placeMatches,
                    chosen = book.place,
                    onTyped = { typedPlace = it },
                    onChoose = { place -> store.update { current -> current.copyPlace(place) } },
                    onBack = { store.go(Routes.SETUP_LOCATION) },
                    onNext = { if (book.place != null) store.go(Routes.SETUP_SPACE) },
                )
            Routes.SETUP_SPACE ->
                SpaceKindScreen(
                    chosen = store.currentSpace()?.kind,
                    onChoose = { kind -> store.startSpace(kind) },
                    onBack = { store.go(if (book.locationDenied) Routes.SETUP_LOCATION_TYPED else Routes.SETUP_LOCATION) },
                    onNext = {
                        when (store.currentSpace()?.kind) {
                            SpaceKind.Outdoors -> store.go(Routes.SETUP_SPACE_OUTDOORS)
                            SpaceKind.Greenhouse -> store.go(Routes.SETUP_SPACE_GREENHOUSE)
                            SpaceKind.Indoors -> store.go(Routes.SETUP_PLANTS)
                            null -> Unit
                        }
                    },
                )
            Routes.SETUP_SPACE_OUTDOORS ->
                OutdoorsScreen(
                    chosen = store.currentSpace()?.outdoorPlace,
                    onChoose = { place -> store.updateCurrentSpace { it.copy(outdoorPlace = place) } },
                    onBack = { store.go(Routes.SETUP_SPACE) },
                    onNext = { if (store.currentSpace()?.outdoorPlace != null) store.go(Routes.SETUP_PLANTS) },
                )
            Routes.SETUP_SPACE_GREENHOUSE ->
                GreenhouseScreen(
                    chosen = store.currentSpace()?.greenhousePlace,
                    onChoose = { place -> store.updateCurrentSpace { it.copy(greenhousePlace = place) } },
                    onBack = { store.go(Routes.SETUP_SPACE) },
                    onNext = { if (store.currentSpace()?.greenhousePlace != null) store.go(Routes.SETUP_PLANTS) },
                )
            Routes.SETUP_PLANTS ->
                PlantsScreen(
                    plants = store.currentSpace()?.plants.orEmpty(),
                    kicker = store.currentSpace()?.let { spaceKicker(it) } ?: "",
                    onAdd = { store.go(Routes.SETUP_PLANTS_ADD) },
                    onBack = {
                        store.go(
                            when (store.currentSpace()?.kind) {
                                SpaceKind.Outdoors -> Routes.SETUP_SPACE_OUTDOORS
                                SpaceKind.Greenhouse -> Routes.SETUP_SPACE_GREENHOUSE
                                else -> Routes.SETUP_SPACE
                            },
                        )
                    },
                    onNext = { if (!store.currentSpace()?.plants.isNullOrEmpty()) store.go(Routes.SETUP_CONTAINER) },
                )
            Routes.SETUP_PLANTS_ADD ->
                PlantsAddScreen(
                    line = plantsChosenLine(book, androidx.compose.ui.platform.LocalContext.current),
                    kicker = store.currentSpace()?.let { spaceKicker(it) } ?: "",
                    chosen = store.currentSpace()?.plants.orEmpty(),
                    onPick = { plant -> togglePlant(store, plant) },
                    onCatalogue = { store.go(Routes.SETUP_PLANTS_CATALOGUE) },
                    onBack = { store.go(Routes.SETUP_PLANTS) },
                    onNext = { store.go(Routes.SETUP_PLANTS) },
                )
            Routes.SETUP_PLANTS_CATALOGUE ->
                CatalogueScreen(
                    typed = catalogueTyped,
                    matches = matchingCatalogue(catalogueTyped),
                    onTyped = { catalogueTyped = it },
                    onPick = { plant -> togglePlant(store, plant) },
                    onBack = { store.go(Routes.SETUP_PLANTS_ADD) },
                    onNext = { store.go(Routes.SETUP_PLANTS) },
                )
            Routes.SETUP_CONTAINER -> {
                val space = store.currentSpace()
                if (space != null) {
                    ContainerScreen(
                        space = space,
                        lengthUnit = book.lengthUnit,
                        onSpace = { next -> store.updateCurrentSpace { next } },
                        onBack = { store.go(Routes.SETUP_PLANTS) },
                        onNext = {
                            val container = store.currentSpace()?.container
                            if (container?.shape != null && container.material != null && container.place != null) {
                                store.update { it.copy(reachedSpaces = true) }
                                store.go(Routes.SETUP_SPACES)
                            }
                        },
                    )
                }
            }
            Routes.SETUP_SPACES ->
                SpacesScreen(
                    spaces = book.spaces,
                    onAddSpace = { store.go(Routes.SETUP_SPACE) },
                    onBack = { store.go(Routes.SETUP_CONTAINER) },
                    onNext = {
                        store.update { it.copy(reachedTime = true) }
                        store.go(Routes.SETUP_TIME)
                    },
                )
            Routes.SETUP_TIME ->
                TimeScreen(
                    amount = book.timeAmount,
                    period = book.timePeriod,
                    onAmount = { amount -> store.update { it.copy(timeAmount = amount) } },
                    onPeriod = { period -> store.update { it.copy(timePeriod = period) } },
                    onBack = { store.go(Routes.SETUP_SPACES) },
                    onNext = { store.go(Routes.SETUP_REVIEW) },
                )
            Routes.SETUP_REVIEW ->
                ReviewScreen(
                    book = book,
                    onBack = { store.go(Routes.SETUP_TIME) },
                    onYes = { store.go(Routes.SETUP_LOADING) },
                )
            Routes.SETUP_LOADING -> {
                LaunchedEffect(Unit) {
                    loadingStage = 0
                    withContext(Dispatchers.IO) {
                        services.connect()
                        store.refreshWeather()
                    }
                    repeat(7) { stage ->
                        loadingStage = stage
                        delay(450)
                    }
                    store.finishSetup()
                }
                LoadingScreen(stage = loadingStage)
            }
            Routes.TODAY ->
                TodayScreen(
                    book = book,
                    online = store.online,
                    onDiary = { store.go(Routes.DIARY) },
                    onSettings = { store.go(Routes.SETTINGS) },
                    onDidIt = { id -> store.markDone(id) },
                    onNotDone = { id, reason, note -> store.markNotDone(id, reason, note) },
                    onAddPhoto = {
                        photoPicker.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly))
                    },
                )
            Routes.DIARY ->
                DiaryScreen(
                    pages = book.diary,
                    onOpen = { date -> store.openPast(date) },
                    onToday = { store.go(Routes.TODAY) },
                )
            Routes.PAST ->
                PastScreen(
                    pageDate = store.pastDate ?: book.todayIso,
                    book = book,
                    onDiary = { store.go(Routes.DIARY) },
                    onEarlier = { date -> store.openPast(date) },
                    onChange = { id, mark -> store.changePast(store.pastDate ?: book.todayIso, id, mark) },
                )
            Routes.SETTINGS ->
                SettingsScreen(
                    onThemes = { store.go(Routes.SETTINGS_THEMES) },
                    onUnits = { store.go(Routes.SETTINGS_UNITS) },
                    onNotifications = { store.go(Routes.SETTINGS_NOTIFICATIONS) },
                    onBack = { store.go(Routes.TODAY) },
                )
            Routes.SETTINGS_THEMES ->
                ThemesScreen(
                    chosen = book.theme,
                    onChoose = { theme: JournalThemeId -> store.update { it.copy(theme = theme) } },
                    onBack = { store.go(Routes.SETTINGS) },
                )
            Routes.SETTINGS_UNITS ->
                UnitsScreen(
                    book = book,
                    onTemperature = { unit -> store.update { it.copy(temperatureUnit = unit) } },
                    onLength = { unit -> store.update { it.copy(lengthUnit = unit) } },
                    onBack = { store.go(Routes.SETTINGS) },
                )
            Routes.SETTINGS_NOTIFICATIONS ->
                NotificationsScreen(
                    on = book.notificationsOn,
                    onChange = { on -> store.update { it.copy(notificationsOn = on) } },
                    onBack = { store.go(Routes.SETTINGS) },
                )
        }
    }
}

private fun goBack(store: GardenStore) {
    when (store.route) {
        Routes.SETUP_LOCATION_TYPED -> store.go(Routes.SETUP_LOCATION)
        Routes.SETUP_SPACE -> store.go(if (store.book.locationDenied) Routes.SETUP_LOCATION_TYPED else Routes.SETUP_LOCATION)
        Routes.SETUP_SPACE_OUTDOORS, Routes.SETUP_SPACE_GREENHOUSE -> store.go(Routes.SETUP_SPACE)
        Routes.SETUP_PLANTS -> store.go(Routes.SETUP_SPACE)
        Routes.SETUP_PLANTS_ADD -> store.go(Routes.SETUP_PLANTS)
        Routes.SETUP_PLANTS_CATALOGUE -> store.go(Routes.SETUP_PLANTS_ADD)
        Routes.SETUP_CONTAINER -> store.go(Routes.SETUP_PLANTS)
        Routes.SETUP_SPACES -> store.go(Routes.SETUP_CONTAINER)
        Routes.SETUP_TIME -> store.go(Routes.SETUP_SPACES)
        Routes.SETUP_REVIEW -> store.go(Routes.SETUP_TIME)
        Routes.DIARY, Routes.SETTINGS -> store.go(Routes.TODAY)
        Routes.PAST -> store.go(Routes.DIARY)
        Routes.SETTINGS_THEMES, Routes.SETTINGS_UNITS, Routes.SETTINGS_NOTIFICATIONS -> store.go(Routes.SETTINGS)
        else -> Unit
    }
}

private fun togglePlant(
    store: GardenStore,
    plant: String,
) {
    store.updateCurrentSpace { space ->
        val plants = space.plants.toMutableList()
        if (plants.contains(plant)) plants.remove(plant) else if (plants.size < 10) plants.add(plant)
        space.copy(plants = plants)
    }
}

private fun plantsChosenLine(
    book: GardenBook,
    context: Context,
): String {
    val place = book.place?.line() ?: ""
    val space = book.spaces.lastOrNull()
    val spaceName =
        when (space?.kind) {
            SpaceKind.Outdoors -> context.getString(R.string.space_phrase_outdoors)
            SpaceKind.Indoors -> context.getString(R.string.space_phrase_indoors)
            SpaceKind.Greenhouse -> context.getString(R.string.space_phrase_greenhouse)
            null -> context.getString(R.string.space_phrase_this)
        }
    return context.getString(R.string.plants_chosen_for, place, spaceName)
}

private fun GardenBook.copyPlace(place: Place): GardenBook {
    val imperial = place.country == "US" || place.country == "LR" || place.country == "MM"
    return copy(
        place = place,
        temperatureUnit = if (imperial) TemperatureUnit.Fahrenheit else TemperatureUnit.Celsius,
        lengthUnit = if (imperial) LengthUnit.Inches else LengthUnit.Centimetres,
    )
}

private fun readPhonePlace(
    context: Context,
    store: GardenStore,
): Place? {
    val manager = context.getSystemService(Context.LOCATION_SERVICE) as LocationManager
    val location =
        manager.getLastKnownLocation(LocationManager.NETWORK_PROVIDER)
            ?: manager.getLastKnownLocation(LocationManager.GPS_PROVIDER)
            ?: return null
    val address = reverseGeocode(context, location.latitude, location.longitude)
    return store.placeFromFix(
        latitude = location.latitude,
        longitude = location.longitude,
        city = address?.locality ?: address?.subAdminArea,
        region = address?.adminArea,
        country = address?.countryCode,
    )
}

private fun reverseGeocode(
    context: Context,
    latitude: Double,
    longitude: Double,
): Address? {
    val geocoder = Geocoder(context, Locale.ENGLISH)
    if (Build.VERSION.SDK_INT < 33) {
        @Suppress("DEPRECATION")
        return geocoder.getFromLocation(latitude, longitude, 1)?.firstOrNull()
    }
    val latch = CountDownLatch(1)
    var found: Address? = null
    geocoder.getFromLocation(latitude, longitude, 1) { matches ->
        found = matches.firstOrNull()
        latch.countDown()
    }
    latch.await(3, TimeUnit.SECONDS)
    return found
}

private fun phoneOnline(context: Context): Boolean {
    val manager = context.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
    val network = manager.activeNetwork ?: return false
    val capabilities = manager.getNetworkCapabilities(network) ?: return false
    return capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
}
