import Foundation
import Shared

extension JournalSession {
    func signInWithGoogle() {
        Task { await finishGoogle() }
    }

    func deleteAccount() {
        Task { await finishDeleteAccount() }
    }

    func deleteGarden() {
        clearGarden()
        offlineQueue.restore(stored: [])
        ledger = GardenLedgerKt.ledgerAfterGardenDeleted(ledger: ledger)
        settingsPane = "main"
        persist()
        route = .setupLocation
        Task { await syncAccount() }
    }

    func clearGarden() {
        garden = .empty()
        heldPage = HeldPageKt.heldPageIn(text: nil)
        diaryDays = []
        photos = []
        heldWeather = nil
        heldWeatherDay = nil
    }

    func removePlant(_ name: String) {
        updateSpace { space in
            space.plants.removeAll { $0 == name }
        }
    }

    private func finishDeleteAccount() async {
        if let session = sessionStore.read(),
           let token = SessionKt.sessionAccessToken(session: session) {
            _ = live.api()?.deleteAccount(accessToken: token)
        }
        sessionStore.clear()
        password = ""
        needsCode = false
        creatingAccount = false
        clearGarden()
        offlineQueue.restore(stored: [])
        ledger = GardenLedgerKt.emptyGardenLedger(ownerId: nil)
        settingsPane = "main"
        accountCheck = .settled
        persist()
        route = .cover
    }
}
