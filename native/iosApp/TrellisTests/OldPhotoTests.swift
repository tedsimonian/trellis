import CoreGraphics
import Foundation
import Shared
import Testing
import UIKit
@testable import Trellis

private final class NoSignal: HttpCall {
    func send(request: HttpRequest) -> HttpResponse? { nil }
}

private func session(of userId: String) -> GardenerSession {
    GardenerSession(
        userId: userId,
        accessToken: "token",
        refreshToken: "refresh",
        expiresAtEpochMs: Int64.max,
        provider: .email
    )
}

@MainActor
@Suite(.serialized)
struct OldPhotoTests {
    private let folder = PhotoFolder(url: URL.temporaryDirectory.appending(path: UUID().uuidString))

    private func storeAnOldPhoto() throws {
        let store = UserDefaults.standard
        for key in store.dictionaryRepresentation().keys where key.hasPrefix("journal.") {
            store.removeObject(forKey: key)
        }
        let canvas = UIGraphicsImageRenderer(size: CGSize(width: 40, height: 20))
        let photo = canvas.jpegData(withCompressionQuality: 1) { _ in }
        let stored: [[String: Any]] = [
            ["id": UUID().uuidString, "jpeg": photo.base64EncodedString(), "tiltDegrees": 4]
        ]
        store.set(try JSONSerialization.data(withJSONObject: stored), forKey: "journal.photos")
    }

    @Test func anOldPhotoGoesToTheAccountThePhoneAlreadyHeld() throws {
        try storeAnOldPhoto()
        let phone = try openedPhone(heldBy: "first")
        let photo = try #require(phone.photos.first)
        #expect(photo.state == .waiting)
        #expect(phone.ledger.ownerId == "first")
        #expect(folder.data(photo.id) != nil)
    }

    @Test func anOldPhotoWithNoAccountIsNeverSentToSomeoneWhoSignsInLater() throws {
        try storeAnOldPhoto()
        let signedOut = try openedPhone(heldBy: nil)
        #expect(signedOut.photos.map(\.state) == [.onlyOnThisPhone])
        let later = try openedPhone(heldBy: "later")
        let photo = try #require(later.photos.first)
        let savedGarden = GardenLedger(
            ownerId: "later",
            accountChecked: true,
            gardenOnAccount: true,
            deleteWaiting: false,
            spaces: [],
            removals: []
        )
        let held = HeldPhotos(ledger: savedGarden, photos: later.photos)
        #expect(JournalPhotoKt.nextPhotoToSettle(held: held, personId: "later", tried: []) == nil)
        #expect(folder.data(photo.id) != nil)
    }

    private func openedPhone(heldBy userId: String?) throws -> JournalSession {
        let http = NoSignal()
        let env = try PublicEnvKt.readPartialPublicEnv(
            source: [
                "SUPABASE_URL": "https://garden.supabase.co",
                "SUPABASE_PUBLISHABLE_KEY": "sb_publishable_000000000000000000000000000000"
            ],
            origin: "a test"
        )
        let sessions = MemorySessionStore()
        if let userId {
            sessions.write(session: session(of: userId))
        }
        return JournalSession(
            places: SharedPlaceLookup(http: http),
            weatherService: SharedDayWeather(http: http),
            catalogue: LivePlantCatalogue(api: nil),
            journal: EmptyGardenJournal(),
            phoneLocation: PhoneLocation(),
            sessionStore: sessions,
            live: LiveServices(env: env, http: http, appVersion: ""),
            photoFolder: folder
        )
    }
}
