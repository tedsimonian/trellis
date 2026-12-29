import CoreLocation
import Foundation
import Shared
import UserNotifications

protocol PlaceLookupServing: AnyObject {
    func places(matching query: String) async -> [JournalPlace]
    func reverse(latitude: Double, longitude: Double) async -> JournalPlace?
}

protocol WeatherServing: AnyObject {
    func reading(for place: JournalPlace, day: String) async -> WeatherReading?
}

protocol PlantCatalogueServing: AnyObject {
    var isReady: Bool { get }
    func prepare() async
    func recommended(place: JournalPlace?, space: JournalSpace) -> [String]
    func named(_ query: String) -> [String]
    func knows(_ name: String) -> Bool
}

protocol GardenJournalServing: AnyObject {
    func pendingTasks(day: String) -> [JournalTask]
}

protocol PhoneLocationServing: AnyObject {
    func requestFix() async throws -> (latitude: Double, longitude: Double)
}

enum SignInFailure: Error {
    case cancelled
    case failed
}

final class KeychainSessionStore: NSObject, SessionStore {
    private let account = "gardener-session"

    func read() -> GardenerSession? {
        guard let raw = SecureStore.read(account: account),
              let data = raw.data(using: .utf8),
              let stored = try? JSONDecoder().decode(StoredSession.self, from: data)
        else { return nil }
        return stored.session()
    }

    func write(session: GardenerSession) {
        let stored = StoredSession(session: session)
        guard let data = try? JSONEncoder().encode(stored),
              let raw = String(data: data, encoding: .utf8)
        else { return }
        SecureStore.save(raw, account: account)
    }

    func clear() {
        SecureStore.delete(account: account)
    }
}

private struct StoredSession: Codable {
    var userId: String
    var accessToken: String
    var refreshToken: String
    var expiresAtEpochMs: Int64
    var provider: String

    init(session: GardenerSession) {
        userId = session.userId
        accessToken = session.accessToken
        refreshToken = session.refreshToken
        expiresAtEpochMs = session.expiresAtEpochMs
        provider = storedProviderName(session.provider)
    }

    func session() -> GardenerSession {
        GardenerSession(
            userId: userId,
            accessToken: accessToken,
            refreshToken: refreshToken,
            expiresAtEpochMs: expiresAtEpochMs,
            provider: restoredProvider(provider)
        )
    }
}

private func storedProviderName(_ provider: SignInProvider) -> String {
    if provider == SignInProvider.google { return "google" }
    if provider == SignInProvider.email { return "email" }
    return "apple"
}

private func restoredProvider(_ name: String) -> SignInProvider {
    if name == "google" { return SignInProvider.google }
    if name == "email" { return SignInProvider.email }
    return SignInProvider.apple
}

struct EmailPasswordGrantRequest {
    let http: HttpCall
    let supabaseUrl: String
    let publishableKey: String
    let path: String
    let email: String
    let password: String
}

enum EmailPasswordGrant {
    static func send(_ grant: EmailPasswordGrantRequest) -> HttpResponse? {
        guard let body = passwordBody(email: grant.email, password: grant.password) else { return nil }
        return grant.http.send(
            request: HttpRequest(
                method: "POST",
                url: joined(grant.supabaseUrl, grant.path),
                headers: [
                    "apikey": grant.publishableKey,
                    "Authorization": "Bearer \(grant.publishableKey)",
                    "Content-Type": "application/json"
                ],
                body: body,
                timeoutMs: LiveServicesKt.SERVICE_TIMEOUT_MS
            )
        )
    }

    private static func passwordBody(email: String, password: String) -> String? {
        let payload = ["email": email, "password": password]
        guard let data = try? JSONSerialization.data(withJSONObject: payload) else { return nil }
        return String(data: data, encoding: .utf8)
    }

    private static func joined(_ base: String, _ path: String) -> String {
        let trimmed = base.hasSuffix("/") ? String(base.dropLast()) : base
        return trimmed + path
    }
}

final class SharedPlaceLookup: PlaceLookupServing {
    private let lookup: PlaceLookup

    init(http: HttpCall) {
        lookup = PlaceLookup(http: http)
    }

    func places(matching query: String) async -> [JournalPlace] {
        let trimmed = query.trimmingCharacters(in: .whitespacesAndNewlines)
        guard trimmed.count >= 2 else { return [] }
        let found = await Task.detached { [lookup] in lookup.search(name: trimmed) }.value
        return (found ?? []).map(JournalBridge.phonePlace)
    }

    func reverse(latitude: Double, longitude: Double) async -> JournalPlace? {
        let geocoder = CLGeocoder()
        let location = CLLocation(latitude: latitude, longitude: longitude)
        let city = (try? await geocoder.reverseGeocodeLocation(location).first)?.locality
        guard let city, !city.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else { return nil }
        let matches = await places(matching: city).compactMap(JournalBridge.sharedPlace)
        guard let matched = PlaceMatchKt.matchingPlaceForCity(city: city, matches: matches) else { return nil }
        guard let gps = PlaceMatchKt.gpsPlaceFromMatch(match: matched, latitude: latitude, longitude: longitude) else {
            return nil
        }
        return JournalBridge.phonePlace(gps)
    }
}

final class SharedDayWeather: WeatherServing {
    private let forecast: DayForecast

    init(http: HttpCall) {
        forecast = DayForecast(http: http)
    }

    func reading(for place: JournalPlace, day: String) async -> WeatherReading? {
        guard let shared = JournalBridge.sharedPlace(place) else { return nil }
        let weather = await Task.detached { [forecast] in
            forecast.today(place: shared, day: day)
        }.value
        return weather.map(JournalBridge.weatherReading)
    }
}

final class LivePlantCatalogue: PlantCatalogueServing {
    private let api: ApiClient?
    private var plants: [CataloguePlant] = []
    private(set) var isReady = false
    private let savedKey = "journal.catalogue"

    init(api: ApiClient?) {
        self.api = api
        if let saved = UserDefaults.standard.string(forKey: savedKey),
           let reading = CatalogueKt.catalogueFrom(body: saved) {
            plants = reading.plants
            isReady = true
        }
    }

    func prepare() async {
        let reading = await Task.detached { [api] in
            api?.readCatalogue(query: "")
        }.value
        guard let reading else { return }
        plants = reading.plants
        isReady = true
        UserDefaults.standard.set(CatalogueKt.catalogueJson(reading: reading), forKey: savedKey)
    }

    func recommended(place: JournalPlace?, space: JournalSpace) -> [String] {
        CatalogueKt.recommendedCatalogueNames(
            plants: plants,
            exposure: exposure(for: space),
            place: place.flatMap(JournalBridge.sharedPlace),
            growingSeasonDays: nil
        )
    }

    func named(_ query: String) -> [String] {
        CatalogueKt.matchingCatalogueNames(plants: plants, typed: query)
    }

    func knows(_ name: String) -> Bool {
        PlantNamesKt.catalogueKnowsPlant(name: name, catalogue: plants)
    }

    private func exposure(for space: JournalSpace) -> String? {
        switch space.kind {
        case .outdoors: GardenKt.EXPOSURE_OUTDOOR
        case .indoors: GardenKt.EXPOSURE_INDOOR
        case .greenhouse: GardenKt.EXPOSURE_GREENHOUSE
        case nil: nil
        }
    }
}

final class EmptyGardenJournal: GardenJournalServing {
    func pendingTasks(day: String) -> [JournalTask] {
        TodayPlanKt.todaysCoaching()
    }
}

final class PhoneLocation: NSObject, PhoneLocationServing, CLLocationManagerDelegate {
    private let manager = CLLocationManager()
    private var continuation: CheckedContinuation<(latitude: Double, longitude: Double), Error>?

    override init() {
        super.init()
        manager.delegate = self
    }

    func requestFix() async throws -> (latitude: Double, longitude: Double) {
        try await withCheckedThrowingContinuation { continuation in
            self.continuation = continuation
            switch manager.authorizationStatus {
            case .notDetermined:
                manager.requestWhenInUseAuthorization()
            case .authorizedAlways, .authorizedWhenInUse:
                manager.requestLocation()
            default:
                continuation.resume(throwing: SignInFailure.failed)
                self.continuation = nil
            }
        }
    }

    func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        guard continuation != nil else { return }
        switch manager.authorizationStatus {
        case .denied, .restricted:
            continuation?.resume(throwing: SignInFailure.failed)
            continuation = nil
        case .authorizedAlways, .authorizedWhenInUse:
            manager.requestLocation()
        default:
            break
        }
    }

    func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        guard let location = locations.last else { return }
        continuation?.resume(returning: (location.coordinate.latitude, location.coordinate.longitude))
        continuation = nil
    }

    func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
        continuation?.resume(throwing: error)
        continuation = nil
    }
}

enum NotificationSwitch {
    static func apply(on: Bool) {
        guard on else { return }
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound]) { _, _ in }
    }
}

func installedAppVersion() -> String {
    Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? ""
}

func publicEnvFromBundle() -> PartialPublicEnv {
    let values: [String: String]
    if let url = Bundle.main.url(forResource: "GeneratedPublicEnv", withExtension: "plist"),
       let loaded = NSDictionary(contentsOf: url) as? [String: String] {
        values = loaded
    } else {
        values = [:]
    }
    do {
        return try PublicEnvKt.readPartialPublicEnv(source: values, origin: "the iOS build")
    } catch {
        return PublicEnvKt.emptyPartialPublicEnv()
    }
}
