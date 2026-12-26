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
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalContext
import app.trellis.CatalogueReading
import app.trellis.DayForecast
import app.trellis.Destination
import app.trellis.EXPOSURE_GREENHOUSE
import app.trellis.EXPOSURE_OUTDOOR
import app.trellis.GardenPlace
import app.trellis.GardenerSession
import app.trellis.JournalTheme
import app.trellis.JournalUnits
import app.trellis.LiveServices
import app.trellis.PlaceLookup
import app.trellis.SessionState
import app.trellis.SignInProvider
import app.trellis.android.garden.AndroidSessionStore
import app.trellis.android.garden.ClerkSignIn
import app.trellis.android.garden.CoverAttempt
import app.trellis.android.garden.GardenDisk
import app.trellis.android.garden.GardenStore
import app.trellis.android.garden.PhoneBook
import app.trellis.android.garden.SignInOutcome
import app.trellis.android.garden.SpaceKind
import app.trellis.android.garden.WeatherKind
import app.trellis.android.garden.greenhouseKindOf
import app.trellis.android.garden.greenhouseLabel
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
import app.trellis.android.screens.CoverActions
import app.trellis.android.screens.CoverForm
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
import app.trellis.matchingCatalogueNames
import app.trellis.platformHttpCall
import app.trellis.recommendedCatalogueNames
import app.trellis.todayPageFrom
import com.clerk.api.Clerk
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.time.Instant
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
                places = PlaceLookup(http),
                forecast = DayForecast(http),
                services = services,
            )
        }
    val clerkSignIn = remember { ClerkSignIn() }
    val clerkReady by Clerk.isInitialized.collectAsState()
    var signInFailed by remember { mutableStateOf(false) }
    var coverEmail by remember { mutableStateOf("") }
    var coverPassword by remember { mutableStateOf("") }
    var coverCode by remember { mutableStateOf("") }
    var coverNeedsCode by remember { mutableStateOf(false) }
    var coverCreatingAccount by remember { mutableStateOf(false) }
    var settingsPane by remember { mutableStateOf("main") }
    var typedPlace by remember { mutableStateOf("") }
    var placeMatches by remember { mutableStateOf<List<GardenPlace>>(emptyList()) }
    var catalogueTyped by remember { mutableStateOf("") }
    var catalogue by remember { mutableStateOf<CatalogueReading?>(null) }
    var catalogueLoading by remember { mutableStateOf(false) }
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

    LaunchedEffect(clerkReady) {
        if (!clerkConfigured() || Clerk.initializationError.value != null) {
            if (store.sessionState is SessionState.SignedIn) {
                store.signOut()
            }
            return@LaunchedEffect
        }
        if (!clerkReady) {
            return@LaunchedEffect
        }
        val held = (store.sessionState as? SessionState.SignedIn)?.session
        val restored =
            clerkSignIn.restoreSession(
                Instant.now().toEpochMilli(),
                held?.provider ?: SignInProvider.Email,
            )
        if (restored != null) {
            store.keepIfSignedIn(SignInOutcome.SignedIn, restored)
        } else if (held != null) {
            store.signOut()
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

    LaunchedEffect(store.destination) {
        val onPlantLists =
            store.destination == Destination.SetupPlantsAdd ||
                store.destination == Destination.SetupPlantsCatalogue
        if (!onPlantLists || catalogue != null) return@LaunchedEffect
        catalogueLoading = true
        catalogue = withContext(Dispatchers.IO) { services.api()?.readCatalogue() }
        catalogueLoading = false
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

    val weather = weatherKindOf(store.book.weather?.word)
    val colors =
        if (store.destination is Destination.Cover) {
            colorsFor(JournalTheme.CleanWhite, WeatherKind.Sunny)
        } else {
            colorsFor(store.book.settings.theme, weather)
        }
    CompositionLocalProvider(LocalJournalColors provides colors) {
        if (shortWait) {
            ShortWaitScreen()
            return@CompositionLocalProvider
        }
        if (clerkConfigured() && !clerkReady) {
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
                    form =
                        CoverForm(
                            email = coverEmail,
                            password = coverPassword,
                            code = coverCode,
                            needsCode = coverNeedsCode,
                            failed = signInFailed,
                            creatingAccount = coverCreatingAccount,
                        ),
                    actions =
                        coverActions(
                            CoverScreenBind(
                                clerkSignIn = clerkSignIn,
                                store = store,
                                email = coverEmail,
                                password = coverPassword,
                                code = coverCode,
                                scope = scope,
                                setEmail = { coverEmail = it },
                                setPassword = { coverPassword = it },
                                setCode = { coverCode = it },
                                setFailed = { signInFailed = it },
                                setNeedsCode = { coverNeedsCode = it },
                                setCreating = { coverCreatingAccount = it },
                                creatingAccount = coverCreatingAccount,
                                clearPassword = { coverPassword = "" },
                            ),
                        ),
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
                    recommended =
                        recommendedCatalogueNames(
                            plants = catalogue?.plants.orEmpty(),
                            exposure = book.setup.exposure,
                            place = book.setup.location,
                            growingSeasonDays = null,
                        ),
                    loading = catalogueLoading,
                    onPick = { plant -> store.togglePlant(plant) },
                    onCatalogue = { store.go(Destination.SetupPlantsCatalogue) },
                    onBack = { store.go(Destination.SetupPlants) },
                    onNext = { store.go(Destination.SetupPlants) },
                )
            }

            Destination.SetupPlantsCatalogue -> {
                CatalogueScreen(
                    typed = catalogueTyped,
                    matches = matchingCatalogueNames(catalogue?.plants.orEmpty(), catalogueTyped),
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
                                scope.launch {
                                    withContext(Dispatchers.IO) { store.deleteAccount() }
                                    clerkSignIn.signOut()
                                }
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
                                scope.launch {
                                    clerkSignIn.signOut()
                                    store.signOut()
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

private fun phoneOnline(context: Context): Boolean {
    val manager = context.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
    val network = manager.activeNetwork ?: return false
    val capabilities = manager.getNetworkCapabilities(network) ?: return false
    return capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
}

private data class CoverScreenBind(
    val clerkSignIn: ClerkSignIn,
    val store: GardenStore,
    val email: String,
    val password: String,
    val code: String,
    val scope: CoroutineScope,
    val setEmail: (String) -> Unit,
    val setPassword: (String) -> Unit,
    val setCode: (String) -> Unit,
    val setFailed: (Boolean) -> Unit,
    val setNeedsCode: (Boolean) -> Unit,
    val setCreating: (Boolean) -> Unit,
    val creatingAccount: Boolean,
    val clearPassword: () -> Unit,
)

private fun coverActions(bind: CoverScreenBind): CoverActions =
    CoverActions(
        onEmail = bind.setEmail,
        onPassword = bind.setPassword,
        onCode = bind.setCode,
        onGoogle = { launchCover(bind) { bind.clerkSignIn.signInWithGoogle(nowMs()) } },
        onSignIn = {
            launchCover(bind) { bind.clerkSignIn.signInWithPassword(coverAttempt(bind)) }
        },
        onCreateAccount = {
            launchCover(bind) { bind.clerkSignIn.createAccount(coverAttempt(bind)) }
        },
        onVerify = { launchCover(bind) { bind.clerkSignIn.verifyCode(coverAttempt(bind)) } },
        onSwitchMode = {
            bind.setCreating(!bind.creatingAccount)
            bind.setFailed(false)
        },
    )

private fun launchCover(
    bind: CoverScreenBind,
    work: suspend () -> Pair<SignInOutcome, GardenerSession?>,
) {
    bind.scope.launch {
        val (outcome, session) = work()
        applyCoverOutcome(bind, outcome, session)
    }
}

private fun applyCoverOutcome(
    bind: CoverScreenBind,
    outcome: SignInOutcome,
    session: GardenerSession?,
) {
    bind.store.keepIfSignedIn(outcome, session)
    bind.setFailed(outcome == SignInOutcome.Failed)
    bind.setNeedsCode(
        outcome == SignInOutcome.NeedsVerification || outcome == SignInOutcome.NeedsDeviceTrust,
    )
    if (outcome == SignInOutcome.SignedIn) {
        bind.clearPassword()
        bind.store.askProductGarden()
    }
}

private fun coverAttempt(bind: CoverScreenBind): CoverAttempt =
    CoverAttempt(
        email = bind.email,
        password = bind.password,
        code = bind.code,
        nowEpochMs = nowMs(),
    )

private fun nowMs(): Long = Instant.now().toEpochMilli()
