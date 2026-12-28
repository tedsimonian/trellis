import Combine
import Foundation
import Network
import Shared
import SwiftUI

@MainActor
final class JournalSession: ObservableObject {
    @Published var route: JournalRoute = .cover
    @Published var garden = GardenDraft.empty()
    @Published var settings = JournalPrefs.starting()
    @Published var weather: WeatherReading?
    @Published var pendingTasks: [JournalCard] = []
    @Published var diaryDays: [JournalDiaryDay] = []
    @Published var photos: [TapedPhoto] = []
    @Published var offline = false
    @Published var lookingUpPlace = false
    @Published var placeQuery = ""
    @Published var placeMatches: [JournalPlace] = []
    @Published var plantQuery = ""
    @Published var locationDenied = false
    @Published var openedFootnote: Int?
    @Published var showsMore = false
    @Published var showsAction = false
    @Published var showsNotDone = false
    @Published var showsChangeWarning = false
    @Published var changingPast = false
    @Published var writtenReason = ""
    @Published var shortNote = ""
    @Published var loadingStage = 0
    @Published var openedPhoto: TapedPhoto?
    @Published var email = ""
    @Published var password = ""
    @Published var signInFailed = false
    @Published var needsCode = false
    @Published var creatingAccount = false
    @Published var settingsPane = "main"

    let places: PlaceLookupServing
    let weatherService: WeatherServing
    let catalogue: PlantCatalogueServing
    let journal: GardenJournalServing
    let phoneLocation: PhoneLocationServing
    let sessionStore: SessionStore
    let live: LiveServices
    let monitor = NWPathMonitor()
    let offlineQueue = OfflineQueue()
    var releasedTasks: [JournalTask] = []

    let gardenKey = "journal.garden"
    let settingsKey = "journal.settings"
    let diaryKey = "journal.diary"
    let tasksKey = "journal.tasks"
    let weatherKey = "journal.weather"
    let photosKey = "journal.photos"
    let marksKey = "journal.offline-marks"

    static func live() -> JournalSession {
        let http = HttpCallKt.sharedHttpCall()
        return JournalSession(
            places: SharedPlaceLookup(http: http),
            weatherService: SharedDayWeather(http: http),
            catalogue: CropFileCatalogue(),
            journal: SampleGardenJournal(),
            phoneLocation: PhoneLocation(),
            sessionStore: KeychainSessionStore(),
            live: LiveServices(env: publicEnvFromBundle(), http: http)
        )
    }

    init(
        places: PlaceLookupServing,
        weatherService: WeatherServing,
        catalogue: PlantCatalogueServing,
        journal: GardenJournalServing,
        phoneLocation: PhoneLocationServing,
        sessionStore: SessionStore,
        live: LiveServices
    ) {
        self.places = places
        self.weatherService = weatherService
        self.catalogue = catalogue
        self.journal = journal
        self.phoneLocation = phoneLocation
        self.sessionStore = sessionStore
        self.live = live
        restore()
        watchNetwork()
        pingServices()
    }

    var theme: JournalLook { settings.theme }

    var currentSpace: JournalSpace {
        garden.spaces[garden.currentSpaceIndex]
    }

    var todayTask: JournalCard? { pendingTasks.first }

    var laterTaskWaiting: Bool { pendingTasks.count > 1 }

    var openingRoute: JournalRoute {
        JournalBridge.openingRoute(store: sessionStore, garden: garden)
    }

    func signInWithEmail() async {
        await finishEmailAccount(.signIn)
    }

    func createEmailAccount() async {
        await finishEmailAccount(.createAccount)
    }

    func verifyClerkCode(_ code: String) async {
        applyClerk(await ClerkGardenAuth.verifyCode(code))
    }

    func showSignIn() {
        creatingAccount = false
        needsCode = false
        signInFailed = false
    }

    func showCreateAccount() {
        creatingAccount = true
        needsCode = false
        signInFailed = false
    }

    func signOut() {
        Task { await finishSignOut() }
    }

    func finishSignOut() async {
        await ClerkGardenAuth.signOut()
        sessionStore.clear()
        password = ""
        needsCode = false
        creatingAccount = false
        signInFailed = false
        settingsPane = "main"
        route = .cover
    }

    func open(_ next: JournalRoute) {
        guard JournalBridge.allowed(next, store: sessionStore) else { return }
        if sessionStore.read() != nil && !garden.setupComplete && !next.isSetup && next != .cover {
            route = openingRoute
            return
        }
        if next.isGardenBook && !garden.setupComplete {
            route = openingRoute
            return
        }
        if next == .setupLocationTyped {
            garden.usedTypedLocation = true
        }
        if next == .settings {
            settingsPane = "main"
        }
        route = next
        persist()
    }

    func goBack() {
        route = routeBeforeBack()
        persist()
    }

    func goNext() {
        if route == .gardenAddContainer {
            savePendingContainer()
            return
        }
        if route == .gardenAddPlant {
            garden.addingFromBook = false
            route = .garden
            persist()
            return
        }
        if let next = nextSetupRoute() {
            route = next
        }
        persist()
    }

    func persistGarden() {
        persist()
    }

    func updateSettings(_ edit: (inout JournalPrefs) -> Void) {
        edit(&settings)
        persist()
        NotificationSwitch.apply(on: settings.notificationsOn)
    }

    private func routeBeforeBack() -> JournalRoute {
        if route.isSetup {
            return setupRouteBeforeBack()
        }
        if route.isGardenBook {
            return gardenBookBack()
        }
        if route == .settings && settingsPane != "main" {
            settingsPane = "main"
            return .settings
        }
        switch route {
        case .past:
            return .diary
        case .diary, .settings:
            return .today
        case .settingsThemes, .settingsUnits, .settingsNotifications:
            return .settings
        case .garden:
            return .settings
        case .gardenAddPlant, .gardenAddContainer, .gardenMoreContainers:
            return .garden
        default:
            return route
        }
    }

    private func gardenBookBack() -> JournalRoute {
        if route == .garden { return .settings }
        garden.addingFromBook = false
        return .garden
    }

    private func setupRouteBeforeBack() -> JournalRoute {
        if route == .setupStart {
            return garden.usedTypedLocation || garden.place == nil ? .setupLocationTyped : .setupLocation
        }
        if route == .setupSpace {
            return garden.alreadyGrowing == true ? .setupDescribe : .setupStart
        }
        if route == .setupPlants {
            return spaceDetailRoute() ?? .setupSpace
        }
        if garden.addingFromBook && (route == .setupPlantsAdd || route == .setupPlantsCatalogue) {
            return route == .setupPlantsCatalogue ? .gardenAddPlant : .garden
        }
        return Self.setupBackRoutes[route] ?? route
    }

    private func nextSetupRoute() -> JournalRoute? {
        switch route {
        case .setupLocation:
            return garden.place == nil ? .setupLocationTyped : .setupStart
        case .setupLocationTyped:
            return typedLocationNext()
        case .setupStart:
            return startNext()
        case .setupDescribe:
            return garden.existingDescription.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
                ? nil : .setupSpace
        case .setupSpace:
            return spaceKindNext()
        case .setupSpaceOutdoors:
            return currentSpace.outdoorPlace == nil ? nil : .setupPlants
        case .setupSpaceGreenhouse:
            return currentSpace.greenhousePlace == nil ? nil : .setupPlants
        case .setupPlants:
            return currentSpace.plants.isEmpty ? nil : .setupPlantsStart
        default:
            return laterSetupRoute()
        }
    }

    private func typedLocationNext() -> JournalRoute? {
        guard garden.place != nil else { return nil }
        garden.usedTypedLocation = true
        return .setupStart
    }

    private func startNext() -> JournalRoute? {
        guard let growing = garden.alreadyGrowing else { return nil }
        return growing ? .setupDescribe : .setupSpace
    }

    private func spaceKindNext() -> JournalRoute? {
        guard let kind = currentSpace.kind else { return nil }
        return JournalRoute.from(RouteKt.destinationAfterSpace(exposure: exposure(for: kind)))
    }

    private func laterSetupRoute() -> JournalRoute? {
        switch route {
        case .setupPlantsAdd, .setupPlantsCatalogue:
            return garden.addingFromBook ? .garden : .setupPlants
        case .setupPlantsStart:
            return garden.startMethod == nil ? nil : .setupContainer
        case .setupContainer:
            return currentSpace.container.isReady ? .setupSpaces : nil
        case .setupSpaces:
            garden.spacesSeen = true
            return .setupTime
        case .setupTime:
            return garden.timeChosen ? .setupReview : nil
        default:
            return nil
        }
    }

    private func exposure(for kind: SpaceKind) -> String {
        switch kind {
        case .outdoors: GardenKt.EXPOSURE_OUTDOOR
        case .greenhouse: GardenKt.EXPOSURE_GREENHOUSE
        case .indoors: GardenKt.EXPOSURE_INDOOR
        }
    }

    func spaceDetailRoute() -> JournalRoute? {
        switch currentSpace.kind {
        case .outdoors: .setupSpaceOutdoors
        case .greenhouse: .setupSpaceGreenhouse
        case .indoors, nil: nil
        }
    }

    private static let setupBackRoutes: [JournalRoute: JournalRoute] = [
        .setupLocationTyped: .setupLocation,
        .setupStart: .setupLocation,
        .setupDescribe: .setupStart,
        .setupSpaceOutdoors: .setupSpace,
        .setupSpaceGreenhouse: .setupSpace,
        .setupPlantsAdd: .setupPlants,
        .setupPlantsCatalogue: .setupPlantsAdd,
        .setupPlantsStart: .setupPlants,
        .setupContainer: .setupPlantsStart,
        .setupSpaces: .setupContainer,
        .setupTime: .setupSpaces,
        .setupReview: .setupTime
    ]
}
