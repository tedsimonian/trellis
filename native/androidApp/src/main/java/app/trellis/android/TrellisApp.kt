package app.trellis.android

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.location.Address
import android.location.Geocoder
import android.location.Location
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
import app.trellis.DayForecast
import app.trellis.Destination
import app.trellis.EXPOSURE_GREENHOUSE
import app.trellis.EXPOSURE_OUTDOOR
import app.trellis.GardenPlace
import app.trellis.JournalUnits
import app.trellis.LiveServices
import app.trellis.PlaceLookup
import app.trellis.SignInProvider
import app.trellis.android.garden.AndroidSessionStore
import app.trellis.android.garden.ClerkCoverResult
import app.trellis.android.garden.ClerkGardenAuth
import app.trellis.android.garden.EmailAccountAction
import app.trellis.android.garden.EmailPasswordSignIn
import app.trellis.android.garden.GardenDisk
import app.trellis.android.garden.GardenStore
import app.trellis.android.garden.PhoneBook
import app.trellis.android.garden.SignInOutcome
import app.trellis.android.garden.SpaceKind
import app.trellis.android.garden.clerkConfigured
import app.trellis.android.garden.greenhouseKindOf
import app.trellis.android.garden.greenhouseLabel
import app.trellis.android.garden.matchingCatalogue
import app.trellis.android.garden.nowIso
import app.trellis.android.garden.outdoorLabel
import app.trellis.android.garden.outdoorPlaceOf
import app.trellis.android.garden.spaceKindOf
import app.trellis.android.garden.todayIso
import app.trellis.android.garden.weatherKindOf
import app.trellis.android.journal.LocalJournalColors
import app.trellis.android.journal.colorsFor
import app.trellis.android.screens.CatalogueScreen
import app.trellis.android.screens.ContainerScreen
import app.trellis.android.screens.CoverScreen
import app.trellis.android.screens.DeleteAccountScreen
import app.trellis.android.screens.DiaryScreen
import app.trellis.android.screens.GardenBookScreen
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
import app.trellis.todayPageFrom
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
                sessions = AndroidSessionStore(context),
                signIn = EmailPasswordSignIn(services.env, http),
                places = PlaceLookup(http),
                forecast = DayForecast(http),
                services = services,
            )
        }
    val clerkAuth = remember { ClerkGardenAuth() }
    val usesClerk = clerkConfigured() && services.env.clerkGardenPublishableKey != null
    var signInFailed by remember { mutableStateOf(false) }
    var needsCode by remember { mutableStateOf(false) }
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var code by remember { mutableStateOf("") }
    var settingsPane by remember { mutableStateOf("main") }
    var typedPlace by remember { mutableStateOf("") }
    var placeMatches by remember { mutableStateOf<List<GardenPlace>>(emptyList()) }
    var catalogueTyped by remember { mutableStateOf("") }
    var shortWait by remember { mutableStateOf(false) }
    var loadingStage by remember { mutableIntStateOf(0) }
    val scope = rememberCoroutineScope()
    val day = todayIso()

    LaunchedEffect(Unit) {
        store.online = phoneOnline(context)
        if (store.book.gardenSaved) {
            withContext(Dispatchers.IO) { store.refreshGarden(day) }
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
                store.update { it.copy(locationDenied = true, setup = it.setup.copy(usedTypedLocation = true)) }
                store.go(Destination.SetupLocationTyped)
            } else {
                scope.launch {
                    shortWait = true
                    val place = withContext(Dispatchers.IO) { readPhonePlace(context, store) }
                    shortWait = false
                    if (place != null) {
                        store.choosePlace(place)
                    } else {
                        store.update { it.copy(setup = it.setup.copy(usedTypedLocation = true)) }
                        store.go(Destination.SetupLocationTyped)
                    }
                }
            }
        }

    val photoPicker =
        rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri ->
            if (uri != null) store.addPhoto(uri.toString())
        }

    val colors = colorsFor(store.book.settings.theme, weatherKindOf(store.book.weather?.word))
    CompositionLocalProvider(LocalJournalColors provides colors) {
        if (shortWait) {
            ShortWaitScreen()
            return@CompositionLocalProvider
        }
        val book = store.book
        val coverOrToday = store.destination is Destination.Cover || store.destination is Destination.Today
        BackHandler(enabled = !coverOrToday) {
            if (store.destination is Destination.Settings && settingsPane != "main") {
                settingsPane = "main"
            } else {
                goBack(store)
            }
        }
        when (val dest = store.destination) {
            Destination.Cover -> {
                CoverScreen(
                    failed = signInFailed,
                    needsCode = needsCode,
                    email = email,
                    password = password,
                    code = code,
                    onGoogle = {
                        if (!usesClerk) {
                            signInFailed = true
                        } else {
                            scope.launch {
                                signInFailed =
                                    !finishCoverSignIn(store, clerkAuth, SignInProvider.Google)
                            }
                        }
                    },
                    onEmail = { email = it },
                    onPassword = { password = it },
                    onCode = { code = it },
                    onSignIn = {
                        scope.launch {
                            finishCoverEmail(
                                CoverEmailAttempt(
                                    store = store,
                                    clerkAuth = clerkAuth,
                                    usesClerk = usesClerk,
                                    email = email,
                                    password = password,
                                    action = EmailAccountAction.SignIn,
                                ),
                            ) { failed, waiting ->
                                signInFailed = failed
                                needsCode = waiting
                                if (!failed && !waiting) password = ""
                            }
                        }
                    },
                    onCreateAccount = {
                        scope.launch {
                            finishCoverEmail(
                                CoverEmailAttempt(
                                    store = store,
                                    clerkAuth = clerkAuth,
                                    usesClerk = usesClerk,
                                    email = email,
                                    password = password,
                                    action = EmailAccountAction.CreateAccount,
                                ),
                            ) { failed, waiting ->
                                signInFailed = failed
                                needsCode = waiting
                                if (!failed && !waiting) password = ""
                            }
                        }
                    },
                    onVerify = {
                        scope.launch {
                            applyClerkResult(store, clerkAuth.verifyCode(code.trim())) { failed, waiting ->
                                signInFailed = failed
                                needsCode = waiting
                            }
                        }
                    },
                )
            }

            Destination.SetupLocation -> {
                LocationAskScreen(
                    onPhoneLocation = { locationPermission.launch(Manifest.permission.ACCESS_COARSE_LOCATION) },
                    onBack = { },
                    onNext = {
                        if (book.setup.location != null) {
                            store.go(Destination.SetupSpace)
                        } else {
                            store.update { it.copy(setup = it.setup.copy(usedTypedLocation = true)) }
                            store.go(Destination.SetupLocationTyped)
                        }
                    },
                )
            }

            Destination.SetupLocationTyped -> {
                LocationTypedScreen(
                    typed = typedPlace,
                    matches = placeMatches,
                    chosen = book.setup.location,
                    onTyped = { typedPlace = it },
                    onChoose = { place -> store.choosePlace(place) },
                    onBack = { store.go(Destination.SetupLocation) },
                    onNext = { if (book.setup.location != null) store.go(Destination.SetupSpace) },
                )
            }

            Destination.SetupSpace -> {
                SpaceKindScreen(
                    chosen = spaceKindOf(book.setup.exposure),
                    onChoose = { kind -> store.startSpace(kind) },
                    onBack = {
                        store.go(if (book.locationDenied) Destination.SetupLocationTyped else Destination.SetupLocation)
                    },
                    onNext = {
                        when (spaceKindOf(book.setup.exposure)) {
                            SpaceKind.Outdoors -> store.go(Destination.SetupSpaceOutdoors)
                            SpaceKind.Greenhouse -> store.go(Destination.SetupSpaceGreenhouse)
                            SpaceKind.Indoors -> store.go(Destination.SetupPlants)
                            null -> Unit
                        }
                    },
                )
            }

            Destination.SetupSpaceOutdoors -> {
                OutdoorsScreen(
                    chosen = outdoorPlaceOf(book.setup.outdoorsPlace),
                    onChoose = { place -> store.updateSetup { it.copy(outdoorsPlace = outdoorLabel(place)) } },
                    onBack = { store.go(Destination.SetupSpace) },
                    onNext = { if (book.setup.outdoorsPlace != null) store.go(Destination.SetupPlants) },
                )
            }

            Destination.SetupSpaceGreenhouse -> {
                GreenhouseScreen(
                    chosen = greenhouseKindOf(book.setup.greenhouseKind),
                    onChoose = { kind -> store.updateSetup { it.copy(greenhouseKind = greenhouseLabel(kind)) } },
                    onBack = { store.go(Destination.SetupSpace) },
                    onNext = { if (book.setup.greenhouseKind != null) store.go(Destination.SetupPlants) },
                )
            }

            Destination.SetupPlants -> {
                PlantsScreen(
                    plants = book.setup.plants.map { it.name },
                    kicker = spaceKicker(book.setup),
                    onAdd = { store.go(Destination.SetupPlantsAdd) },
                    onRemove = { name -> store.removeSavedPlant(name) },
                    onBack = {
                        store.go(
                            when (book.setup.exposure) {
                                EXPOSURE_OUTDOOR -> Destination.SetupSpaceOutdoors
                                EXPOSURE_GREENHOUSE -> Destination.SetupSpaceGreenhouse
                                else -> Destination.SetupSpace
                            },
                        )
                    },
                    onNext = { if (book.setup.plants.isNotEmpty()) store.go(Destination.SetupContainer) },
                )
            }

            Destination.SetupPlantsAdd -> {
                PlantsAddScreen(
                    line = plantsChosenLine(book, context),
                    kicker = spaceKicker(book.setup),
                    chosen = book.setup.plants.map { it.name },
                    onPick = { plant -> store.togglePlant(plant) },
                    onCatalogue = { store.go(Destination.SetupPlantsCatalogue) },
                    onBack = { store.go(Destination.SetupPlants) },
                    onNext = { store.go(Destination.SetupPlants) },
                )
            }

            Destination.SetupPlantsCatalogue -> {
                CatalogueScreen(
                    typed = catalogueTyped,
                    matches = matchingCatalogue(catalogueTyped),
                    onTyped = { catalogueTyped = it },
                    onPick = { plant -> store.togglePlant(plant) },
                    onBack = { store.go(Destination.SetupPlantsAdd) },
                    onNext = { store.go(Destination.SetupPlants) },
                )
            }

            Destination.SetupContainer -> {
                ContainerScreen(
                    draft = book.setup,
                    lengthUnit = book.settings.units.length,
                    measurementsOpen = book.measurementsOpen,
                    onContainer = { next -> store.updateSetup { it.copy(container = next) } },
                    onMeasurements = { store.update { it.copy(measurementsOpen = true) } },
                    onBack = { store.go(Destination.SetupPlants) },
                    onNext = {
                        val container = store.book.setup.container
                        if (container?.shape != null && container.material != null && container.place != null) {
                            store.updateSetup { it.copy(spacesSeen = true) }
                            store.go(Destination.SetupSpaces)
                        }
                    },
                )
            }

            Destination.SetupSpaces -> {
                SpacesScreen(
                    drafts = book.extraSetups + book.setup,
                    onAddSpace = {
                        store.startAnotherSpace()
                        store.go(Destination.SetupSpace)
                    },
                    onBack = { store.go(Destination.SetupContainer) },
                    onNext = { store.go(Destination.SetupTime) },
                )
            }

            Destination.SetupTime -> {
                TimeScreen(
                    amount = book.setup.timeAmount ?: 15,
                    choice = book.timeChoice,
                    onAmount = { amount -> store.setTime(amount, book.timeChoice) },
                    onChoice = { choice -> store.setTime(book.setup.timeAmount ?: 15, choice) },
                    onBack = { store.go(Destination.SetupSpaces) },
                    onNext = { store.go(Destination.SetupReview) },
                )
            }

            Destination.SetupReview -> {
                ReviewScreen(
                    book = book,
                    onBack = { store.go(Destination.SetupTime) },
                    onYes = {
                        store.updateSetup { it.copy(reviewAccepted = true) }
                        store.go(Destination.SetupLoading)
                    },
                )
            }

            Destination.SetupLoading -> {
                LaunchedEffect(Unit) {
                    loadingStage = 0
                    withContext(Dispatchers.IO) {
                        services.connect()
                        store.refreshWeather(day)
                    }
                    repeat(7) { stage ->
                        loadingStage = stage
                        delay(450)
                    }
                    withContext(Dispatchers.IO) { store.finishSetup(day) }
                }
                LoadingScreen(stage = loadingStage)
            }

            Destination.Today -> {
                TodayScreen(
                    book = book,
                    page = todayPageFrom(day, book.weather, book.pending, !store.online),
                    onDiary = { store.go(Destination.Diary) },
                    onDidIt = { id -> store.markDone(id, day, nowIso()) },
                    onNotDone = { id, reason, note -> store.markNotDone(id, reason, note, day, nowIso()) },
                    onAddPhoto = {
                        photoPicker.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly))
                    },
                )
            }

            Destination.Diary -> {
                DiaryScreen(
                    pages = book.diary,
                    onOpen = { date -> store.go(Destination.Past(date)) },
                    onSettings = { store.go(Destination.Settings) },
                    onToday = { store.go(Destination.Today) },
                )
            }

            is Destination.Past -> {
                PastScreen(
                    pageDate = dest.day,
                    book = book,
                    onDiary = { store.go(Destination.Diary) },
                    onEarlier = { date -> store.go(Destination.Past(date)) },
                    onChange = { index, done -> store.changePast(dest.day, index, done) },
                )
            }

            Destination.Settings -> {
                when (settingsPane) {
                    "garden" -> {
                        GardenBookScreen(
                            book = book,
                            onRemovePlant = { name -> store.removeSavedPlant(name) },
                            onDeleteGarden = {
                                settingsPane = "main"
                                store.deleteGarden()
                            },
                            onBack = { settingsPane = "main" },
                        )
                    }

                    "delete" -> {
                        DeleteAccountScreen(
                            onDelete = {
                                settingsPane = "main"
                                store.deleteAccount()
                            },
                            onBack = { settingsPane = "main" },
                        )
                    }

                    else -> {
                        SettingsScreen(
                            onThemes = { store.go(Destination.SettingsThemes) },
                            onUnits = { store.go(Destination.SettingsUnits) },
                            onNotifications = { store.go(Destination.SettingsNotifications) },
                            onGarden = { settingsPane = "garden" },
                            onDeleteAccount = { settingsPane = "delete" },
                            onSignOut = {
                                store.signOut()
                                if (usesClerk) {
                                    scope.launch { clerkAuth.signOut() }
                                }
                            },
                            onBack = { store.go(Destination.Today) },
                        )
                    }
                }
            }

            Destination.SettingsThemes -> {
                ThemesScreen(
                    chosen = book.settings.theme,
                    onChoose = { theme -> store.setTheme(theme) },
                    onBack = { store.go(Destination.Settings) },
                )
            }

            Destination.SettingsUnits -> {
                UnitsScreen(
                    book = book,
                    onTemperature = { unit ->
                        store.setUnits(JournalUnits(unit, book.settings.units.length))
                    },
                    onLength = { unit ->
                        store.setUnits(JournalUnits(book.settings.units.temperature, unit))
                    },
                    onBack = { store.go(Destination.Settings) },
                )
            }

            Destination.SettingsNotifications -> {
                NotificationsScreen(
                    on = book.settings.notificationsOn,
                    onChange = { on -> store.setNotifications(on) },
                    onBack = { store.go(Destination.Settings) },
                )
            }
        }
    }
}

private fun goBack(store: GardenStore) {
    when (store.destination) {
        Destination.SetupLocationTyped -> {
            store.go(Destination.SetupLocation)
        }

        Destination.SetupSpace -> {
            store.go(if (store.book.locationDenied) Destination.SetupLocationTyped else Destination.SetupLocation)
        }

        Destination.SetupSpaceOutdoors, Destination.SetupSpaceGreenhouse -> {
            store.go(Destination.SetupSpace)
        }

        Destination.SetupPlants -> {
            store.go(Destination.SetupSpace)
        }

        Destination.SetupPlantsAdd -> {
            store.go(Destination.SetupPlants)
        }

        Destination.SetupPlantsCatalogue -> {
            store.go(Destination.SetupPlantsAdd)
        }

        Destination.SetupContainer -> {
            store.go(Destination.SetupPlants)
        }

        Destination.SetupSpaces -> {
            store.go(Destination.SetupContainer)
        }

        Destination.SetupTime -> {
            store.go(Destination.SetupSpaces)
        }

        Destination.SetupReview -> {
            store.go(Destination.SetupTime)
        }

        Destination.Diary, Destination.Settings -> {
            store.go(Destination.Today)
        }

        is Destination.Past -> {
            store.go(Destination.Diary)
        }

        Destination.SettingsThemes, Destination.SettingsUnits, Destination.SettingsNotifications -> {
            store.go(Destination.Settings)
        }

        else -> {
            Unit
        }
    }
}

private fun plantsChosenLine(
    book: PhoneBook,
    context: Context,
): String {
    val place = book.setup.location?.label ?: ""
    val spaceName =
        when (spaceKindOf(book.setup.exposure)) {
            SpaceKind.Outdoors -> context.getString(R.string.space_phrase_outdoors)
            SpaceKind.Indoors -> context.getString(R.string.space_phrase_indoors)
            SpaceKind.Greenhouse -> context.getString(R.string.space_phrase_greenhouse)
            null -> context.getString(R.string.space_phrase_this)
        }
    return context.getString(R.string.plants_chosen_for, place, spaceName)
}

private fun readPhonePlace(
    context: Context,
    store: GardenStore,
): GardenPlace? {
    val location = lastKnownPhoneLocation(context) ?: return null
    val address = reverseGeocode(context, location.latitude, location.longitude)
    return store.placeFromFix(
        latitude = location.latitude,
        longitude = location.longitude,
        city = address?.locality ?: address?.subAdminArea,
        region = address?.adminArea,
        country = address?.countryCode,
    )
}

/** Reads the last known fix, or null when location permission is missing or the call is refused. */
private fun lastKnownPhoneLocation(context: Context): Location? {
    val coarseGranted =
        context.checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) ==
            PackageManager.PERMISSION_GRANTED
    val fineGranted =
        context.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) ==
            PackageManager.PERMISSION_GRANTED
    if (!coarseGranted && !fineGranted) {
        return null
    }
    val manager = context.getSystemService(Context.LOCATION_SERVICE) as LocationManager
    return try {
        val networkFix =
            if (coarseGranted || fineGranted) {
                manager.getLastKnownLocation(LocationManager.NETWORK_PROVIDER)
            } else {
                null
            }
        networkFix
            ?: if (fineGranted) {
                manager.getLastKnownLocation(LocationManager.GPS_PROVIDER)
            } else {
                null
            }
    } catch (_: SecurityException) {
        null
    }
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

private suspend fun finishCoverSignIn(
    store: GardenStore,
    clerkAuth: ClerkGardenAuth,
    provider: SignInProvider,
): Boolean =
    when (val result = clerkAuth.signInWith(provider)) {
        is ClerkCoverResult.SignedIn -> {
            store.acceptSession(result.session)
            true
        }

        ClerkCoverResult.NeedsCode, ClerkCoverResult.Failed -> {
            false
        }
    }

private data class CoverEmailAttempt(
    val store: GardenStore,
    val clerkAuth: ClerkGardenAuth,
    val usesClerk: Boolean,
    val email: String,
    val password: String,
    val action: EmailAccountAction,
)

private suspend fun finishCoverEmail(
    attempt: CoverEmailAttempt,
    then: (failed: Boolean, needsCode: Boolean) -> Unit,
) {
    if (!attempt.usesClerk) {
        val outcome =
            withContext(Dispatchers.IO) {
                attempt.store.finishEmailAccount(attempt.email, attempt.password, attempt.action)
            }
        then(outcome == SignInOutcome.Failed, false)
        return
    }
    val result =
        if (attempt.action == EmailAccountAction.CreateAccount) {
            attempt.clerkAuth.createAccount(attempt.email.trim(), attempt.password)
        } else {
            attempt.clerkAuth.signInWithPassword(attempt.email.trim(), attempt.password)
        }
    applyClerkResult(attempt.store, result, then)
}

private fun applyClerkResult(
    store: GardenStore,
    result: ClerkCoverResult,
    then: (failed: Boolean, needsCode: Boolean) -> Unit,
) {
    when (result) {
        is ClerkCoverResult.SignedIn -> {
            store.acceptSession(result.session)
            then(false, false)
        }

        ClerkCoverResult.NeedsCode -> {
            then(false, true)
        }

        ClerkCoverResult.Failed -> {
            then(true, false)
        }
    }
}

private fun phoneOnline(context: Context): Boolean {
    val manager = context.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
    val network = manager.activeNetwork ?: return false
    val capabilities = manager.getNetworkCapabilities(network) ?: return false
    return capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
}
