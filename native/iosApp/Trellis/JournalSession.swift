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

    let places: PlaceLookupServing
    let weatherService: WeatherServing
    let catalogue: PlantCatalogueServing
    let journal: GardenJournalServing
    let phoneLocation: PhoneLocationServing
    let sessionStore: SessionStore
    let live: LiveServices
    private let monitor = NWPathMonitor()
    private let offlineQueue = OfflineQueue()
    private var releasedTasks: [JournalTask] = []

    private let gardenKey = "journal.garden"
    private let settingsKey = "journal.settings"
    private let diaryKey = "journal.diary"
    private let tasksKey = "journal.tasks"
    private let weatherKey = "journal.weather"
    private let photosKey = "journal.photos"
    private let marksKey = "journal.offline-marks"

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

    func signOut() {
        sessionStore.clear()
        password = ""
        route = .cover
    }

    func open(_ next: JournalRoute) {
        guard JournalBridge.allowed(next, store: sessionStore) else { return }
        if sessionStore.read() != nil && !garden.setupComplete && !next.isSetup && next != .cover {
            route = openingRoute
            return
        }
        if next == .setupLocationTyped {
            garden.usedTypedLocation = true
        }
        route = next
        persist()
    }

    func goBack() {
        switch route {
        case .cover, .today, .setupLoading:
            break
        case .setupLocation:
            break
        case .setupLocationTyped:
            route = .setupLocation
        case .setupSpace:
            route = garden.usedTypedLocation || garden.place == nil ? .setupLocationTyped : .setupLocation
        case .setupSpaceOutdoors, .setupSpaceGreenhouse:
            route = .setupSpace
        case .setupPlants:
            route = spaceDetailRoute() ?? .setupSpace
        case .setupPlantsAdd:
            route = .setupPlants
        case .setupPlantsCatalogue:
            route = .setupPlantsAdd
        case .setupContainer:
            route = .setupPlants
        case .setupSpaces:
            route = .setupContainer
        case .setupTime:
            route = .setupSpaces
        case .setupReview:
            route = .setupTime
        case .past:
            route = .diary
        case .diary, .settings:
            route = .today
        case .settingsThemes, .settingsUnits, .settingsNotifications:
            route = .settings
        }
        persist()
    }

    func goNext() {
        switch route {
        case .setupLocation:
            if garden.place == nil {
                garden.usedTypedLocation = true
                route = .setupLocationTyped
            } else {
                route = .setupSpace
            }
        case .setupLocationTyped:
            guard garden.place != nil else { return }
            garden.usedTypedLocation = true
            route = .setupSpace
        case .setupSpace:
            guard let kind = currentSpace.kind else { return }
            let exposure = kind == .outdoors ? GardenKt.EXPOSURE_OUTDOOR : kind == .greenhouse ? GardenKt.EXPOSURE_GREENHOUSE : GardenKt.EXPOSURE_INDOOR
            route = JournalRoute.from(RouteKt.destinationAfterSpace(exposure: exposure))
        case .setupSpaceOutdoors:
            guard currentSpace.outdoorPlace != nil else { return }
            route = .setupPlants
        case .setupSpaceGreenhouse:
            guard currentSpace.greenhousePlace != nil else { return }
            route = .setupPlants
        case .setupPlants:
            guard !currentSpace.plants.isEmpty else { return }
            route = .setupContainer
        case .setupPlantsAdd, .setupPlantsCatalogue:
            route = .setupPlants
        case .setupContainer:
            guard currentSpace.container.isReady else { return }
            route = .setupSpaces
        case .setupSpaces:
            garden.spacesSeen = true
            route = .setupTime
        case .setupTime:
            garden.timeChosen = true
            route = .setupReview
        default:
            break
        }
        persist()
    }

    func usePhoneLocation() async {
        lookingUpPlace = true
        defer { lookingUpPlace = false }
        do {
            let fix = try await phoneLocation.requestFix()
            if let place = await places.reverse(latitude: fix.latitude, longitude: fix.longitude) {
                garden.place = place
                locationDenied = false
                persist()
            }
        } catch {
            locationDenied = true
            garden.usedTypedLocation = true
            route = .setupLocationTyped
            persist()
        }
    }

    func searchPlaces() async {
        lookingUpPlace = true
        placeMatches = await places.places(matching: placeQuery)
        lookingUpPlace = false
    }

    func choose(place: JournalPlace) {
        garden.place = place
        persist()
    }

    func choose(kind: SpaceKind) {
        updateSpace { space in
            space.kind = kind
            if kind != .outdoors { space.outdoorPlace = nil }
            if kind != .greenhouse { space.greenhousePlace = nil }
        }
    }

    func choose(outdoor: OutdoorPlace) {
        updateSpace { $0.outdoorPlace = outdoor }
    }

    func choose(greenhouse: JournalGreenhouse) {
        updateSpace { $0.greenhousePlace = greenhouse }
    }

    func persistGarden() {
        persist()
    }

    func updateSettings(_ edit: (inout JournalPrefs) -> Void) {
        edit(&settings)
        persist()
        NotificationSwitch.apply(on: settings.notificationsOn)
    }

    func togglePlant(_ name: String) {
        updateSpace { space in
            if let index = space.plants.firstIndex(of: name) {
                space.plants.remove(at: index)
            } else if space.plants.count < FreeAccount.plantLimit {
                space.plants.append(name)
            }
        }
    }

    func addPlant(_ name: String) {
        updateSpace { space in
            guard !space.plants.contains(name), space.plants.count < FreeAccount.plantLimit else { return }
            space.plants.append(name)
        }
    }

    func saveGarden() async {
        garden.reviewAccepted = true
        route = .setupLoading
        for stage in 0..<7 {
            loadingStage = stage
            try? await Task.sleep(nanoseconds: 450_000_000)
        }
        garden.setupComplete = true
        persist()
        await loadAccount()
        await refreshWeather()
        route = .today
    }

    func markDone() {
        guard let task = todayTask else { return }
        record(task: task, outcome: .done, reason: nil)
    }

    func keepNotDone(reason: String) {
        guard let task = todayTask else { return }
        record(task: task, outcome: .notDone, reason: reason)
        showsNotDone = false
        writtenReason = ""
        shortNote = ""
    }

    func confirmPastChange() {
        showsChangeWarning = false
        changingPast = true
    }

    func leavePastChange() {
        showsChangeWarning = false
        changingPast = false
    }

    func changePast(dayId: String, lineId: UUID, outcome: TaskOutcome) {
        guard let dayIndex = diaryDays.firstIndex(where: { $0.id == dayId }),
              let lineIndex = diaryDays[dayIndex].lines.firstIndex(where: { $0.id == lineId })
        else { return }
        diaryDays[dayIndex].lines[lineIndex].outcome = outcome
        changingPast = false
        persist()
    }

    func flipPast(toOlder: Bool) {
        guard case let .past(dayId) = route else { return }
        let ordered = diaryDays.sorted { $0.date > $1.date }
        guard let index = ordered.firstIndex(where: { $0.id == dayId }) else { return }
        let nextIndex = toOlder ? index + 1 : index - 1
        guard ordered.indices.contains(nextIndex) else { return }
        route = .past(ordered[nextIndex].id)
    }

    func addPhoto(_ data: Data) {
        let tilts = [-7.0, 4.0, -3.0, 6.0]
        let photo = TapedPhoto(id: UUID(), jpeg: data, tiltDegrees: tilts[photos.count % tilts.count])
        photos.append(photo)
        persist()
    }

    func refreshWeather() async {
        guard let place = garden.place else { return }
        if let reading = await weatherService.reading(for: place, day: JournalDayFormat.key(Date())) {
            weather = reading
            persist()
        }
    }

    private func finishEmailAccount(_ action: EmailAccountAction) async {
        let trimmedEmail = email.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmedEmail.isEmpty, !password.isEmpty else {
            route = .cover
            return
        }
        guard let session = await exchangeEmail(action, email: trimmedEmail, password: password) else {
            route = .cover
            return
        }
        sessionStore.write(session: session)
        password = ""
        await loadAccount()
        route = openingRoute
        persist()
        if garden.setupComplete {
            await refreshWeather()
        }
    }

    private func exchangeEmail(
        _ action: EmailAccountAction,
        email: String,
        password: String
    ) async -> GardenerSession? {
        let now = JournalBridge.nowEpochMs()
        guard let supabaseUrl = live.env.supabaseUrl,
              let publishableKey = live.env.supabasePublishableKey
        else {
            return JournalBridge.localSession(provider: .email, nowEpochMs: now)
        }
        let path = action == .createAccount ? emailSignupPath : emailPasswordPath
        let http = HttpCallKt.sharedHttpCall()
        let response = await Task.detached {
            EmailPasswordGrant.send(
                http: http,
                supabaseUrl: supabaseUrl,
                publishableKey: publishableKey,
                path: path,
                email: email,
                password: password
            )
        }.value
        guard let body = response?.body,
              (response?.status ?? 0) >= httpSuccessMin,
              (response?.status ?? 0) < httpSuccessLimit
        else {
            return nil
        }
        return AuthSessionKt.gardenerSessionFrom(body: body, nowEpochMs: now, provider: .email)
    }

    private func loadAccount() async {
        guard let session = sessionStore.read(), !JournalBridge.isLocal(session),
              let account = live.gardenAccount(session: session)
        else {
            showPending(journal.pendingTasks(day: JournalDayFormat.key(Date())))
            return
        }
        let read = await Task.detached { account.readGarden() }.value
        if read is GardenRead.Held {
            garden.setupComplete = true
        }
        if let tasks = await Task.detached { account.readReleasedTasks() }.value, !tasks.isEmpty {
            releasedTasks = tasks
            showPending(tasks)
        } else {
            showPending(journal.pendingTasks(day: JournalDayFormat.key(Date())))
        }
        persist()
    }

    private func showPending(_ tasks: [JournalTask]) {
        releasedTasks = tasks
        let page = JournalBridge.todayPage(
            day: JournalDayFormat.key(Date()),
            weather: weather,
            pending: tasks,
            offline: offline
        )
        var cards: [JournalCard] = []
        if let task = page.task {
            cards.append(JournalBridge.card(from: task))
        }
        if page.anotherTaskWaiting {
            cards.append(contentsOf: tasks.dropFirst().map(JournalBridge.card))
        }
        pendingTasks = cards
    }

    private func record(task: JournalCard, outcome: TaskOutcome, reason: String?) {
        pendingTasks.removeAll { $0.id == task.id }
        releasedTasks.removeAll { $0.id == task.id }
        let today = Date()
        let key = JournalDayFormat.key(today)
        let line = DiaryLine(
            id: UUID(),
            taskId: task.id,
            title: task.title,
            outcome: outcome,
            reason: reason,
            note: shortNote.isEmpty ? nil : shortNote,
            photoJPEG: photos.last?.jpeg
        )
        if let index = diaryDays.firstIndex(where: { $0.id == key }) {
            diaryDays[index].lines.append(line)
        } else {
            diaryDays.append(
                JournalDiaryDay(
                    id: key,
                    date: today,
                    weather: weather ?? WeatherReading(kind: .overcast, celsius: 0),
                    lines: [line]
                )
            )
        }
        persist()
        queueMark(task: task, outcome: outcome, note: line.note, day: key)
        showPending(releasedTasks)
    }

    private func queueMark(task: JournalCard, outcome: TaskOutcome, note: String?, day: String) {
        let mark = OfflineMark(
            taskKey: task.id,
            occurredAt: JournalBridge.isoNow(),
            answer: outcome == .done ? OfflineQueueKt.ANSWER_DONE : OfflineQueueKt.ANSWER_DECLINED,
            answeredOn: day,
            note: note,
            photoPath: nil,
            synced: false
        )
        offlineQueue.enqueue(mark: mark)
        persistMarks()
        if !offline {
            Task { await syncOfflineMarks() }
        }
    }

    private func spaceDetailRoute() -> JournalRoute? {
        switch currentSpace.kind {
        case .outdoors: .setupSpaceOutdoors
        case .greenhouse: .setupSpaceGreenhouse
        case .indoors, nil: nil
        }
    }

    private func updateSpace(_ edit: (inout JournalSpace) -> Void) {
        let index = garden.currentSpaceIndex
        edit(&garden.spaces[index])
        persist()
    }

    private func restore() {
        restoreMarks()
        Task { await refreshExpiredSession() }
        garden = decode(gardenKey) ?? .empty()
        settings = decode(settingsKey) ?? .starting()
        diaryDays = decode(diaryKey) ?? []
        weather = decode(weatherKey)
        photos = decode(photosKey) ?? []
        showPending(journal.pendingTasks(day: JournalDayFormat.key(Date())))
        route = openingRoute
        Task {
            await refreshExpiredSession()
            await loadAccount()
            route = openingRoute
        }
    }

    private func persist() {
        encode(garden, key: gardenKey)
        encode(settings, key: settingsKey)
        encode(diaryDays, key: diaryKey)
        encode(pendingTasks, key: tasksKey)
        encode(weather, key: weatherKey)
        encode(photos, key: photosKey)
        persistMarks()
    }

    private func encode<T: Encodable>(_ value: T?, key: String) {
        guard let value, let data = try? JSONEncoder().encode(value) else { return }
        UserDefaults.standard.set(data, forKey: key)
    }

    private func decode<T: Decodable>(_ key: String) -> T? {
        guard let data = UserDefaults.standard.data(forKey: key) else { return nil }
        return try? JSONDecoder().decode(T.self, from: data)
    }

    private func watchNetwork() {
        monitor.pathUpdateHandler = { [weak self] path in
            Task { @MainActor in
                let wasOffline = self?.offline ?? false
                self?.offline = path.status != .satisfied
                if wasOffline && path.status == .satisfied {
                    await self?.syncOfflineMarks()
                    await self?.loadAccount()
                    await self?.refreshWeather()
                }
            }
        }
        monitor.start(queue: DispatchQueue(label: "journal.network"))
    }

    private func persistMarks() {
        let stored = offlineQueue.snapshot().map(StoredOfflineMark.init)
        encode(stored, key: marksKey)
    }

    private func restoreMarks() {
        let stored: [StoredOfflineMark] = decode(marksKey) ?? []
        offlineQueue.restore(stored: stored.map(\.mark))
    }

    private func syncOfflineMarks() async {
        guard let session = sessionStore.read(), !JournalBridge.isLocal(session),
              let account = live.gardenAccount(session: session)
        else { return }
        for mark in offlineQueue.pending() {
            let body = OfflineQueueKt.answerRecordJson(mark: mark)
            let response = await Task.detached { account.recordAnswer(answerJson: body) }.value
            if let status = response?.status, (200..<300).contains(Int(status)) {
                offlineQueue.markSynced(taskKey: mark.taskKey, occurredAt: mark.occurredAt)
            }
        }
        persistMarks()
    }

    private func refreshExpiredSession() async {
        guard let session = sessionStore.read(), !JournalBridge.isLocal(session) else { return }
        let now = JournalBridge.nowEpochMs()
        guard session.expiresAtEpochMs <= now, let client = live.supabase() else { return }
        let response = await Task.detached { client.refreshSession(refreshToken: session.refreshToken) }.value
        guard let body = response?.body,
              let refreshed = AuthSessionKt.gardenerSessionFrom(
                body: body,
                nowEpochMs: now,
                provider: session.provider
              )
        else {
            sessionStore.clear()
            route = .cover
            return
        }
        sessionStore.write(session: refreshed)
    }

    private func pingServices() {
        let services = live
        DispatchQueue.global(qos: .utility).async {
            _ = services.connect()
        }
    }
}

private struct StoredOfflineMark: Codable {
    var taskKey: String
    var occurredAt: String
    var answer: String
    var answeredOn: String
    var note: String?
    var photoPath: String?
    var synced: Bool

    init(_ mark: OfflineMark) {
        taskKey = mark.taskKey
        occurredAt = mark.occurredAt
        answer = mark.answer
        answeredOn = mark.answeredOn
        note = mark.note
        photoPath = mark.photoPath
        synced = mark.synced
    }

    var mark: OfflineMark {
        OfflineMark(
            taskKey: taskKey,
            occurredAt: occurredAt,
            answer: answer,
            answeredOn: answeredOn,
            note: note,
            photoPath: photoPath,
            synced: synced
        )
    }
}

private enum EmailAccountAction {
    case signIn
    case createAccount
}

private let emailPasswordPath = "/auth/v1/token?grant_type=password"
private let emailSignupPath = "/auth/v1/signup"
private let httpSuccessMin: Int32 = 200
private let httpSuccessLimit: Int32 = 300

