import AuthenticationServices
import CoreLocation
import Foundation
import GoogleSignIn
import Shared
import UIKit
import UserNotifications

protocol SignInServing: AnyObject {
    func appleIdToken() async throws -> String
    func googleIdToken() async throws -> String
    func signOutGoogle()
}

protocol PlaceLookupServing: AnyObject {
    func places(matching query: String) async -> [JournalPlace]
    func reverse(latitude: Double, longitude: Double) async -> JournalPlace?
}

protocol WeatherServing: AnyObject {
    func reading(for place: JournalPlace, day: String) async -> WeatherReading?
}

protocol PlantCatalogueServing: AnyObject {
    func recommended(place: JournalPlace?, space: JournalSpace) -> [String]
    func named(_ query: String) -> [String]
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
        provider = session.provider == SignInProvider.google ? "google" : "apple"
    }

    func session() -> GardenerSession {
        GardenerSession(
            userId: userId,
            accessToken: accessToken,
            refreshToken: refreshToken,
            expiresAtEpochMs: expiresAtEpochMs,
            provider: provider == "google" ? SignInProvider.google : SignInProvider.apple
        )
    }
}

final class AppleGoogleSignIn: NSObject, SignInServing, ASAuthorizationControllerDelegate, ASAuthorizationControllerPresentationContextProviding {
    private var appleContinuation: CheckedContinuation<String, Error>?

    func appleIdToken() async throws -> String {
        try await withCheckedThrowingContinuation { continuation in
            appleContinuation = continuation
            let request = ASAuthorizationAppleIDProvider().createRequest()
            request.requestedScopes = []
            let controller = ASAuthorizationController(authorizationRequests: [request])
            controller.delegate = self
            controller.presentationContextProvider = self
            controller.performRequests()
        }
    }

    func googleIdToken() async throws -> String {
        try GoogleSignInClients.configure()
        guard let presenter = GoogleSignInClients.presentingViewController() else {
            throw SignInFailure.failed
        }
        do {
            let result = try await GIDSignIn.sharedInstance.signIn(withPresenting: presenter)
            guard let token = result.user.idToken?.tokenString, !token.isEmpty else {
                throw SignInFailure.failed
            }
            return token
        } catch let error as GIDSignInError where error.code == .canceled {
            throw SignInFailure.cancelled
        } catch {
            throw SignInFailure.failed
        }
    }

    func signOutGoogle() {
        GoogleSignInClients.signOut()
    }

    func presentationAnchor(for controller: ASAuthorizationController) -> ASPresentationAnchor {
        UIApplication.shared.connectedScenes
            .compactMap { $0 as? UIWindowScene }
            .flatMap(\.windows)
            .first { $0.isKeyWindow } ?? ASPresentationAnchor()
    }

    func authorizationController(controller: ASAuthorizationController, didCompleteWithAuthorization authorization: ASAuthorization) {
        guard let credential = authorization.credential as? ASAuthorizationAppleIDCredential,
              let tokenData = credential.identityToken,
              let token = String(data: tokenData, encoding: .utf8)
        else {
            appleContinuation?.resume(throwing: SignInFailure.failed)
            appleContinuation = nil
            return
        }
        appleContinuation?.resume(returning: token)
        appleContinuation = nil
    }

    func authorizationController(controller: ASAuthorizationController, didCompleteWithError error: Error) {
        let cancelled = (error as? ASAuthorizationError)?.code == .canceled
        appleContinuation?.resume(throwing: cancelled ? SignInFailure.cancelled : SignInFailure.failed)
        appleContinuation = nil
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
        let query = city ?? JournalCopy.location
        let matches = await places(matching: query)
        if var match = matches.first(where: { $0.label.localizedCaseInsensitiveContains(query) }) ?? matches.first {
            match.latitude = latitude
            match.longitude = longitude
            match.source = GardenKt.LOCATION_SOURCE_GPS
            if match.timezone.isEmpty || match.timezone == "UTC" {
                if let timezone = await timezoneAt(latitude: latitude, longitude: longitude) {
                    match.timezone = timezone
                }
            }
            return match
        }
        return JournalPlace(
            label: query,
            latitude: latitude,
            longitude: longitude,
            timezone: await timezoneAt(latitude: latitude, longitude: longitude) ?? "UTC",
            country: "ZZ",
            admin1: nil,
            source: GardenKt.LOCATION_SOURCE_GPS
        )
    }

    private func timezoneAt(latitude: Double, longitude: Double) async -> String? {
        await Task.detached { [lookup] in
            lookup.timezoneAt(latitude: latitude, longitude: longitude)
        }.value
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

final class CropFileCatalogue: PlantCatalogueServing {
    static let names = [
        "Basil", "Beet", "Bell pepper", "Broccoli", "Bush bean", "Cabbage", "Calendula",
        "Cantaloupe", "Carrot", "Cauliflower", "Celosia", "Cherry tomato", "Chili pepper", "Cilantro",
        "Cosmos", "Cucumber", "Dill", "Eggplant", "French marigold", "Green onion", "Kale", "Kohlrabi",
        "Lettuce", "Mustard", "Nasturtium", "Parsley", "Parsnip", "Pea", "Radish", "Spinach",
        "Sunflower", "Sweet corn", "Sweet pea", "Swiss chard", "Turnip", "Watermelon",
        "Winter squash", "Zinnia", "Zucchini",
    ]

    func recommended(place: JournalPlace?, space: JournalSpace) -> [String] {
        Array(Self.names.prefix(3))
    }

    func named(_ query: String) -> [String] {
        let trimmed = query.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return [] }
        return Self.names.filter { $0.localizedCaseInsensitiveContains(trimmed) }
    }
}

final class SampleGardenJournal: GardenJournalServing {
    func pendingTasks(day: String) -> [JournalTask] {
        TodayPlanKt.sampleTodayPlan().tasks.map { task in
            JournalBridge.releasedTask(id: task.id, headline: task.title, body: task.detail, day: day)
        }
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
            manager.requestWhenInUseAuthorization()
            manager.requestLocation()
        }
    }

    func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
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

func publicEnvFromBundle() -> PartialPublicEnv {
    let values: [String: String]
    if let url = Bundle.main.url(forResource: "GeneratedPublicEnv", withExtension: "plist"),
       let loaded = NSDictionary(contentsOf: url) as? [String: String]
    {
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
