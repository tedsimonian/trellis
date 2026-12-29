package app.trellis.android

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.location.Address
import android.location.Geocoder
import android.location.Location
import android.location.LocationManager
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.os.Build
import android.speech.RecognizerIntent
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.platform.LocalContext
import androidx.lifecycle.compose.LifecycleResumeEffect
import app.trellis.AccountCheck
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
import app.trellis.android.garden.AndroidSessionStore
import app.trellis.android.garden.CatalogueDisk
import app.trellis.android.garden.EmailAccountAction
import app.trellis.android.garden.EmailAccountAttempt
import app.trellis.android.garden.EmailPasswordSignIn
import app.trellis.android.garden.GardenDisk
import app.trellis.android.garden.GardenStore
import app.trellis.android.garden.GooglePkce
import app.trellis.android.garden.PhoneBook
import app.trellis.android.garden.SignInOutcome
import app.trellis.android.garden.SpaceKind
import app.trellis.android.garden.WeatherKind
import app.trellis.android.garden.drafts
import app.trellis.android.garden.emptyContainer
import app.trellis.android.garden.greenhouseKindOf
import app.trellis.android.garden.greenhouseLabel
import app.trellis.android.garden.nowIso
import app.trellis.android.garden.outdoorLabel
import app.trellis.android.garden.outdoorPlaceOf
import app.trellis.android.garden.refreshHeldSession
import app.trellis.android.garden.spaceKindOf
import app.trellis.android.garden.weatherKindOf
import app.trellis.android.journal.LocalJournalColors
import app.trellis.android.journal.colorsFor
import app.trellis.android.screens.AccountCheckScreen
import app.trellis.android.screens.CatalogueScreen
import app.trellis.android.screens.ContainerScreen
import app.trellis.android.screens.CoverActions
import app.trellis.android.screens.CoverForm
import app.trellis.android.screens.CoverScreen
import app.trellis.android.screens.DeleteAccountScreen
import app.trellis.android.screens.DescribeGardenScreen
import app.trellis.android.screens.DiaryScreen
import app.trellis.android.screens.GardenBookScreen
import app.trellis.android.screens.GardenStartScreen
import app.trellis.android.screens.GreenhouseScreen
import app.trellis.android.screens.LoadingScreen
import app.trellis.android.screens.LocationAskScreen
import app.trellis.android.screens.LocationTypedScreen
import app.trellis.android.screens.MoreContainersScreen
import app.trellis.android.screens.NotificationsScreen
import app.trellis.android.screens.OutdoorsScreen
import app.trellis.android.screens.PastScreen
import app.trellis.android.screens.PlantsAddScreen
import app.trellis.android.screens.PlantsScreen
import app.trellis.android.screens.PlantsStartScreen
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
import app.trellis.canAddPlant
import app.trellis.canAddSpace
import app.trellis.catalogueKnowsPlant
import app.trellis.destinationAfterLocation
import app.trellis.matchingCatalogueNames
import app.trellis.pendingTaskNoticeHeadline
import app.trellis.platformHttpCall
import app.trellis.recommendedCatalogueNames
import app.trellis.startAnswerReady
import app.trellis.todayPageFrom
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
fun TrellisApp(
    services: LiveServices,
    oauthCallback: String?,
    onOauthHandled: () -> Unit,
    openBrowser: (String) -> Unit,
) {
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
    val emailSignIn = remember { EmailPasswordSignIn(services.env, http) }
    val googlePkce = remember { GooglePkce(services.env, http) }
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
    val catalogueDisk = remember { CatalogueDisk(context) }
    var catalogue by remember { mutableStateOf(catalogueDisk.read()) }
    var catalogueLoading by remember { mutableStateOf(false) }
    var catalogueFailed by remember { mutableStateOf(false) }
    var catalogueRetry by remember { mutableIntStateOf(0) }
    var shortWait by remember { mutableStateOf(false) }
    var loadingStage by remember { mutableIntStateOf(0) }
    val scope = rememberCoroutineScope()
    val day = store.gardenDay()

    LaunchedEffect(Unit) {
        if (store.book.gardenSaved) withContext(Dispatchers.IO) { store.refreshWeather(day) }
    }

    LaunchedEffect(Unit) {
        store.openHeldBook()
        snapshotFlow { store.syncRequest }.collect { withContext(Dispatchers.IO) { store.syncAccount() } }
    }

    DisposableEffect(Unit) {
        val stopWatching = watchNetwork(context, store)
        onDispose { stopWatching() }
    }

    LifecycleResumeEffect(Unit) {
        store.requestSync()
        onPauseOrDispose { }
    }

    LaunchedEffect(oauthCallback) {
        val callback = oauthCallback ?: return@LaunchedEffect
        if (!googlePkce.isCallback(callback)) {
            onOauthHandled()
            return@LaunchedEffect
        }
        val (outcome, session) =
            withContext(Dispatchers.IO) { googlePkce.finish(callback, nowMs()) }
        store.keepIfSignedIn(outcome, session)
        signInFailed = outcome == SignInOutcome.Failed
        if (outcome == SignInOutcome.SignedIn) {
            coverPassword = ""
        }
        onOauthHandled()
    }

    LaunchedEffect(typedPlace) {
        if (typedPlace.isBlank()) {
            placeMatches = emptyList()
            return@LaunchedEffect
        }
        delay(250)
        placeMatches = withContext(Dispatchers.IO) { store.searchPlaces(typedPlace) }
    }

    LaunchedEffect(store.destination, catalogueRetry) {
        val onPlantLists =
            store.destination == Destination.SetupPlants ||
                store.destination == Destination.SetupPlantsAdd ||
                store.destination == Destination.SetupPlantsCatalogue ||
                store.destination == Destination.GardenAddPlant
        if (!onPlantLists) return@LaunchedEffect
        if (catalogue == null) {
            catalogue = catalogueDisk.read()
        }
        catalogueLoading = catalogue == null
        catalogueFailed = false
        val fresh = withContext(Dispatchers.IO) { services.api()?.readCatalogue() }
        if (fresh != null) {
            catalogue = fresh
            catalogueDisk.write(fresh)
            catalogueFailed = false
        } else if (catalogue == null) {
            catalogueFailed = true
        }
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
                        store.go(Destination.SetupStart)
                    } else {
                        store.update { it.copy(setup = it.setup.copy(usedTypedLocation = true)) }
                        store.go(Destination.SetupLocationTyped)
                    }
                }
            }
        }

    val photoPicker =
        rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri ->
            val taskId =
                store.book.pending
                    .firstOrNull()
                    ?.id
                    .orEmpty()
            if (uri != null) store.addPhoto(uri.toString(), taskId)
        }

    val speechPicker =
        rememberLauncherForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
            val spoken =
                result.data
                    ?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)
                    ?.firstOrNull()
                    ?.trim()
                    .orEmpty()
            if (spoken.isNotEmpty()) {
                val held =
                    store.book.setup.existingDescription
                        .orEmpty()
                val next = if (held.isBlank()) spoken else "$held $spoken"
                store.updateSetup { it.copy(existingDescription = next) }
            }
        }

    val weather = weatherKindOf(store.book.weather?.word)
    val colors =
        if (store.destination is Destination.Cover) {
            colorsFor(JournalTheme.CleanWhite, WeatherKind.Sunny)
        } else {
            colorsFor(store.book.settings.theme, weather ?: WeatherKind.Overcast)
        }
    CompositionLocalProvider(LocalJournalColors provides colors) {
        if (shortWait) {
            ShortWaitScreen()
            return@CompositionLocalProvider
        }
        if (store.accountCheck != AccountCheck.Settled) {
            AccountCheckScreen(
                check = store.accountCheck,
                conflict = store.gardenConflict,
                onTryAgain = store::checkAccountAgain,
                onKeepAccount = store::keepAccountGarden,
                onKeepPhone = store::keepPhoneGarden,
                onSignOut = store::signOut,
            )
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
                                emailSignIn = emailSignIn,
                                googlePkce = googlePkce,
                                openBrowser = openBrowser,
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
                    place = book.setup.location,
                    onPhoneLocation = { locationPermission.launch(Manifest.permission.ACCESS_COARSE_LOCATION) },
                    onBack = { },
                    onNext = {
                        val next = destinationAfterLocation(book.setup.location != null)
                        if (next == Destination.SetupLocationTyped) {
                            store.update { it.copy(setup = it.setup.copy(usedTypedLocation = true)) }
                        }
                        store.go(next)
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
                    onNext = { if (book.setup.location != null) store.go(Destination.SetupStart) },
                )
            }

            Destination.SetupStart -> {
                GardenStartScreen(
                    alreadyGrowing = book.setup.alreadyGrowing,
                    onChoose = { growing -> store.updateSetup { it.copy(alreadyGrowing = growing) } },
                    onBack = {
                        store.go(if (book.locationDenied) Destination.SetupLocationTyped else Destination.SetupLocation)
                    },
                    onNext = {
                        when (book.setup.alreadyGrowing) {
                            true -> store.go(Destination.SetupDescribe)
                            false -> store.go(Destination.SetupSpace)
                            null -> Unit
                        }
                    },
                )
            }

            Destination.SetupDescribe -> {
                DescribeGardenScreen(
                    description = book.setup.existingDescription.orEmpty(),
                    onDescription = { text -> store.updateSetup { it.copy(existingDescription = text) } },
                    onSpeak = { speechPicker.launch(speechIntent()) },
                    onPhoto = {
                        photoPicker.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly))
                    },
                    onBack = { store.go(Destination.SetupStart) },
                    onNext = {
                        if (!book.setup.existingDescription.isNullOrBlank()) store.go(Destination.SetupSpace)
                    },
                )
            }

            Destination.SetupSpace -> {
                SpaceKindScreen(
                    chosen = spaceKindOf(book.setup.exposure),
                    onChoose = { kind -> store.startSpace(kind) },
                    onBack = {
                        store.go(
                            if (book.setup.alreadyGrowing == true) {
                                Destination.SetupDescribe
                            } else {
                                Destination.SetupStart
                            },
                        )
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
                    onNext = {
                        val names = catalogue?.plants
                        val known =
                            names != null &&
                                book.setup.plants.isNotEmpty() &&
                                book.setup.plants.all { catalogueKnowsPlant(it.name, names) }
                        if (known) store.go(Destination.SetupPlantsStart)
                    },
                )
            }

            Destination.SetupPlantsAdd -> {
                PlantsAddScreen(
                    line = plantsChosenLine(book, context),
                    kicker = spaceKicker(book.setup),
                    chosen = book.setup.plants.map { it.name },
                    recommended = recommendedFor(book, catalogue),
                    loading = catalogueLoading,
                    loadFailed = catalogueFailed,
                    onPick = { plant ->
                        if (catalogueNamesHold(catalogue, plant)) store.togglePlant(plant)
                    },
                    onCatalogue = { store.go(Destination.SetupPlantsCatalogue) },
                    onRetry = { catalogueRetry += 1 },
                    onBack = {
                        store.update { it.copy(addingFromBook = false) }
                        store.go(if (book.addingFromBook) Destination.GardenBook else Destination.SetupPlants)
                    },
                    onNext = {
                        store.update { it.copy(addingFromBook = false) }
                        store.go(if (book.addingFromBook) Destination.GardenBook else Destination.SetupPlants)
                    },
                )
            }

            Destination.SetupPlantsCatalogue -> {
                CatalogueScreen(
                    typed = catalogueTyped,
                    matches = matchingCatalogueNames(catalogue?.plants.orEmpty(), catalogueTyped),
                    loading = catalogueLoading,
                    loadFailed = catalogueFailed,
                    onTyped = { catalogueTyped = it },
                    onPick = { plant ->
                        if (!catalogueNamesHold(catalogue, plant)) return@CatalogueScreen
                        if (book.addingFromBook) {
                            store.holdPlantForStart(plant)
                            if (store.pendingPlantName == plant) store.go(Destination.GardenAddPlantStart)
                        } else {
                            store.togglePlant(plant)
                        }
                    },
                    onRetry = { catalogueRetry += 1 },
                    onBack = { store.go(if (book.addingFromBook) Destination.GardenAddPlant else Destination.SetupPlantsAdd) },
                    onNext = {
                        store.update { it.copy(addingFromBook = false) }
                        store.go(if (book.addingFromBook) Destination.GardenBook else Destination.SetupPlants)
                    },
                )
            }

            Destination.SetupPlantsStart -> {
                PlantsStartScreen(
                    startMethod = book.setup.startMethod,
                    startedAsNote = book.setup.startedAsNote.orEmpty(),
                    onChoose = { method ->
                        store.updateSetup {
                            it.copy(
                                startMethod = method,
                                startedAsNote = if (method == app.trellis.START_OTHER) it.startedAsNote else null,
                            )
                        }
                    },
                    onNote = { note -> store.updateSetup { it.copy(startedAsNote = note) } },
                    onBack = { store.go(Destination.SetupPlants) },
                    onNext = {
                        if (startAnswerReady(store.book.setup.startMethod, store.book.setup.startedAsNote)) {
                            store.go(Destination.SetupContainer)
                        }
                    },
                )
            }

            Destination.SetupContainer -> {
                ContainerScreen(
                    draft = book.setup,
                    lengthUnit = book.settings.units.length,
                    measurementsOpen = book.measurementsOpen,
                    onContainer = { next -> store.updateSetup { it.copy(container = next) } },
                    onMeasurements = { store.update { it.copy(measurementsOpen = true) } },
                    onBack = { store.go(Destination.SetupPlantsStart) },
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
                    drafts = book.drafts(),
                    onAddSpace = {
                        if (canAddSpace(book.drafts())) {
                            store.startAnotherSpace()
                            store.go(Destination.SetupSpace)
                        }
                    },
                    onBack = { store.go(Destination.SetupContainer) },
                    onNext = { store.go(Destination.SetupTime) },
                )
            }

            Destination.SetupTime -> {
                TimeScreen(
                    amount = book.setup.timeAmount,
                    choice = book.timeChoice,
                    onAmount = { amount -> store.setTime(amount, book.timeChoice) },
                    onChoice = { choice ->
                        val amount = book.setup.timeAmount
                        if (amount != null) store.setTime(amount, choice)
                    },
                    onBack = { store.go(Destination.SetupSpaces) },
                    onNext = { if (book.setup.timeAmount != null) store.go(Destination.SetupReview) },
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
                    loadingStage = 2
                    val saved = withContext(Dispatchers.IO) { store.finishSetup(day) }
                    loadingStage = 6
                    if (!saved) store.go(Destination.SetupReview)
                }
                LoadingScreen(stage = loadingStage)
            }

            Destination.Today -> {
                TodayScreen(
                    book = book,
                    page = todayPageFrom(day, book.weather, book.pending, !store.online),
                    photos =
                        book.pending
                            .firstOrNull()
                            ?.let { store.photosFor(it.id) }
                            .orEmpty(),
                    onDiary = { store.go(Destination.Diary) },
                    onSettings = { store.go(Destination.Settings) },
                    onGarden = { store.go(Destination.GardenBook) },
                    onDidIt = { id -> store.markDone(id, day, nowIso()) },
                    onNotDone = { id, reason, note -> store.markNotDone(id, reason, note, day, nowIso()) },
                    onAddPhoto = {
                        photoPicker.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly))
                    },
                )
            }

            Destination.Diary -> {
                LaunchedEffect(Unit) { store.loadOlderDays() }
                DiaryScreen(
                    pages = book.diary,
                    onOpen = { date -> store.go(Destination.Past(date)) },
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
                            onChooseAgain = store::choosePlantAgain,
                            onFinishContainer = store::finishContainer,
                            onAddPlant = {
                                if (canAddPlant(book.drafts())) {
                                    store.update { it.copy(addingFromBook = true) }
                                    store.go(Destination.GardenAddPlant)
                                }
                            },
                            onAddContainer = {
                                store.update {
                                    it.copy(
                                        addingFromBook = true,
                                        pendingContainer = emptyContainer(),
                                        measurementsOpen = false,
                                    )
                                }
                                store.go(Destination.GardenAddContainer)
                            },
                            onAddSpace = {
                                if (!canAddSpace(book.drafts())) return@GardenBookScreen
                            },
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
                                }
                            },
                            onBack = { settingsPane = "main" },
                        )
                    }

                    else -> {
                        SettingsScreen(
                            appVersion = BuildConfig.VERSION_NAME,
                            onThemes = { store.go(Destination.SettingsThemes) },
                            onUnits = { store.go(Destination.SettingsUnits) },
                            onNotifications = { store.go(Destination.SettingsNotifications) },
                            onGarden = {
                                if (!book.askedMoreContainers && book.setup.extraContainers.isEmpty()) {
                                    store.go(Destination.GardenMoreContainers)
                                } else {
                                    store.go(Destination.GardenBook)
                                }
                            },
                            onDeleteAccount = { settingsPane = "delete" },
                            onSignOut = { store.signOut() },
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
                    pendingHeadline = pendingTaskNoticeHeadline(book.pending),
                    onChange = { on -> store.setNotifications(on) },
                    onBack = { store.go(Destination.Settings) },
                )
            }

            Destination.GardenBook -> {
                GardenBookScreen(
                    book = book,
                    onRemovePlant = { name -> store.removeSavedPlant(name) },
                    onChooseAgain = store::choosePlantAgain,
                    onFinishContainer = store::finishContainer,
                    onAddPlant = {
                        if (canAddPlant(book.drafts())) {
                            store.update { it.copy(addingFromBook = true) }
                            store.go(Destination.GardenAddPlant)
                        }
                    },
                    onAddContainer = {
                        store.update {
                            it.copy(
                                addingFromBook = true,
                                pendingContainer = emptyContainer(),
                                measurementsOpen = false,
                            )
                        }
                        store.go(Destination.GardenAddContainer)
                    },
                    onAddSpace = {},
                    onDeleteGarden = { store.deleteGarden() },
                    onBack = { store.go(Destination.Settings) },
                )
            }

            Destination.GardenAddPlant -> {
                PlantsAddScreen(
                    line = plantsChosenLine(book, context),
                    kicker = spaceKicker(book.setup),
                    chosen = book.setup.plants.map { it.name },
                    recommended = recommendedFor(book, catalogue),
                    loading = catalogueLoading,
                    loadFailed = catalogueFailed,
                    onPick = { plant ->
                        if (!catalogueNamesHold(catalogue, plant)) return@PlantsAddScreen
                        store.holdPlantForStart(plant)
                        if (store.pendingPlantName == plant) store.go(Destination.GardenAddPlantStart)
                    },
                    onCatalogue = { store.go(Destination.SetupPlantsCatalogue) },
                    onRetry = { catalogueRetry += 1 },
                    onBack = {
                        store.update { it.copy(addingFromBook = false) }
                        store.go(Destination.GardenBook)
                    },
                    onNext = {
                        store.update { it.copy(addingFromBook = false) }
                        store.go(Destination.GardenBook)
                    },
                )
            }

            Destination.GardenAddPlantStart -> {
                PlantsStartScreen(
                    startMethod = store.pendingStartMethod,
                    startedAsNote = store.pendingStartedAsNote,
                    onChoose = { method -> store.choosePendingStart(method) },
                    onNote = { note -> store.notePendingStart(note) },
                    onBack = { store.go(Destination.GardenAddPlant) },
                    onNext = {
                        if (store.commitPendingPlant()) store.go(Destination.GardenBook)
                    },
                )
            }

            Destination.GardenAddContainer -> {
                ContainerScreen(
                    draft = book.setup.copy(container = book.pendingContainer ?: emptyContainer()),
                    lengthUnit = book.settings.units.length,
                    measurementsOpen = book.measurementsOpen,
                    onContainer = { next -> store.update { it.copy(pendingContainer = next) } },
                    onMeasurements = { store.update { it.copy(measurementsOpen = true) } },
                    onBack = { store.go(Destination.GardenBook) },
                    onNext = {
                        val pending = store.book.pendingContainer
                        if (pending?.shape != null && pending.material != null && pending.place != null) {
                            store.addContainer(pending)
                            store.update { it.copy(pendingContainer = null, addingFromBook = false) }
                            store.go(Destination.GardenBook)
                        }
                    },
                )
            }

            Destination.GardenMoreContainers -> {
                MoreContainersScreen(
                    onYes = {
                        store.update { it.copy(askedMoreContainers = true) }
                        store.go(Destination.GardenAddContainer)
                    },
                    onNotNow = {
                        store.update { it.copy(askedMoreContainers = true) }
                        store.go(Destination.GardenBook)
                    },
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

        Destination.SetupStart -> {
            store.go(if (store.book.locationDenied) Destination.SetupLocationTyped else Destination.SetupLocation)
        }

        Destination.SetupDescribe -> {
            store.go(Destination.SetupStart)
        }

        Destination.SetupSpace -> {
            store.go(
                if (store.book.setup.alreadyGrowing == true) Destination.SetupDescribe else Destination.SetupStart,
            )
        }

        Destination.SetupSpaceOutdoors, Destination.SetupSpaceGreenhouse -> {
            store.go(Destination.SetupSpace)
        }

        Destination.SetupPlants -> {
            store.go(
                when (store.book.setup.exposure) {
                    EXPOSURE_OUTDOOR -> Destination.SetupSpaceOutdoors
                    EXPOSURE_GREENHOUSE -> Destination.SetupSpaceGreenhouse
                    else -> Destination.SetupSpace
                },
            )
        }

        Destination.SetupPlantsAdd -> {
            val fromBook = store.book.addingFromBook
            store.update { it.copy(addingFromBook = false) }
            store.go(if (fromBook) Destination.GardenBook else Destination.SetupPlants)
        }

        Destination.SetupPlantsCatalogue -> {
            store.go(if (store.book.addingFromBook) Destination.GardenAddPlant else Destination.SetupPlantsAdd)
        }

        Destination.SetupPlantsStart -> {
            store.go(Destination.SetupPlants)
        }

        Destination.GardenAddPlantStart -> {
            store.go(Destination.GardenAddPlant)
        }

        Destination.SetupContainer -> {
            store.go(Destination.SetupPlantsStart)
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

        Destination.GardenBook -> {
            store.go(Destination.Settings)
        }

        Destination.GardenAddPlant, Destination.GardenAddContainer, Destination.GardenMoreContainers -> {
            store.go(Destination.GardenBook)
        }

        else -> {}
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
    )
}

private fun catalogueNamesHold(
    catalogue: CatalogueReading?,
    name: String,
): Boolean {
    val plants = catalogue?.plants ?: return false
    return catalogueKnowsPlant(name, plants)
}

private fun recommendedFor(
    book: PhoneBook,
    catalogue: CatalogueReading?,
): List<String> =
    recommendedCatalogueNames(
        plants = catalogue?.plants.orEmpty(),
        exposure = book.setup.exposure,
        place = book.setup.location,
        growingSeasonDays = null,
    )

private fun speechIntent(): Intent =
    Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).putExtra(
        RecognizerIntent.EXTRA_LANGUAGE_MODEL,
        RecognizerIntent.LANGUAGE_MODEL_FREE_FORM,
    )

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

/**
 * Follows the phone's signal. The waiting answers and changes go out when it comes back.
 *
 * @returns the call that stops watching
 */
private fun watchNetwork(
    context: Context,
    store: GardenStore,
): () -> Unit {
    val manager = context.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
    val callback =
        object : ConnectivityManager.NetworkCallback() {
            override fun onAvailable(network: Network) {
                store.online = true
                store.requestSync()
            }

            override fun onLost(network: Network) {
                store.online = false
            }
        }
    store.online = phoneOnline(context)
    manager.registerDefaultNetworkCallback(callback)
    return { manager.unregisterNetworkCallback(callback) }
}

private fun phoneOnline(context: Context): Boolean {
    val manager = context.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
    val network = manager.activeNetwork ?: return false
    val capabilities = manager.getNetworkCapabilities(network) ?: return false
    return capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
}

private data class CoverScreenBind(
    val emailSignIn: EmailPasswordSignIn,
    val googlePkce: GooglePkce,
    val openBrowser: (String) -> Unit,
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
        onGoogle = {
            val address = bind.googlePkce.start()
            if (address == null) {
                bind.setFailed(true)
            } else {
                bind.openBrowser(address)
            }
        },
        onSignIn = {
            launchEmail(bind, EmailAccountAction.SignIn)
        },
        onCreateAccount = {
            launchEmail(bind, EmailAccountAction.CreateAccount)
        },
        onVerify = { bind.setFailed(true) },
        onSwitchMode = {
            bind.setCreating(!bind.creatingAccount)
            bind.setFailed(false)
        },
    )

private fun launchEmail(
    bind: CoverScreenBind,
    action: EmailAccountAction,
) {
    bind.scope.launch {
        val (outcome, session) =
            withContext(Dispatchers.IO) {
                bind.emailSignIn.finish(
                    EmailAccountAttempt(
                        email = bind.email,
                        password = bind.password,
                        nowEpochMs = nowMs(),
                        action = action,
                    ),
                )
            }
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
    }
}

private fun nowMs(): Long = Instant.now().toEpochMilli()
