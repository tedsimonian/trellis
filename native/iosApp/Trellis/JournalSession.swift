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
    @Published var catalogueReady = false
    @Published var catalogueLoading = false
    @Published var locationDenied = false
    @Published var openedFootnote: Footnote?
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
        let live = LiveServices(env: publicEnvFromBundle(), http: http, appVersion: installedAppVersion())
        return JournalSession(
            places: SharedPlaceLookup(http: http),
            weatherService: SharedDayWeather(http: http),
            catalogue: LivePlantCatalogue(api: live.api()),
            journal: EmptyGardenJournal(),
            phoneLocation: PhoneLocation(),
            sessionStore: KeychainSessionStore(),
            live: live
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

    var answeredToday: Bool {
        diaryDays.contains { $0.id == gardenDayKey && !$0.lines.isEmpty }
    }

    var todayPageKind: TodayPageKind {
        JournalBridge.todayPage(
            day: gardenDayKey,
            weather: weather,
            pending: releasedTasks,
            offline: offline,
            answeredToday: answeredToday
        ).kind
    }

    var gardenTimezone: String? { garden.place?.timezone }

    var gardenDayKey: String { JournalDayFormat.key(Date(), timezone: gardenTimezone) }

    func photosForToday() -> [TapedPhoto] {
        guard let taskId = todayTask?.id else { return [] }
        return photos.filter { $0.taskId == taskId || $0.taskId.isEmpty }
    }

    var openingRoute: JournalRoute {
        JournalBridge.openingRoute(store: sessionStore, garden: garden)
    }

    func signInWithEmail() async {
        await finishEmailAccount(.signIn)
    }

    func createEmailAccount() async {
        await finishEmailAccount(.createAccount)
    }

    func verifyCoverCode(_ code: String) async {
        signInFailed = true
        needsCode = false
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
        sessionStore.clear()
        password = ""
        needsCode = false
        creatingAccount = false
        signInFailed = false
        settingsPane = "main"
        route = .cover
    }

    func persistGarden() {
        persist()
    }

    func updateSettings(_ edit: (inout JournalPrefs) -> Void) {
        edit(&settings)
        persist()
        NotificationSwitch.apply(on: settings.notificationsOn)
    }
}
