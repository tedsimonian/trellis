import Foundation
import Shared

extension JournalSession {
    func signInWithGoogle() {
        Task { await finishGoogle() }
    }

    /**
     Deletes the account and then clears this phone. Answers false, and leaves everything on the
     phone, when the server did not confirm it.
     */
    func deleteAccount() async -> Bool {
        guard await accountDeletedOnServer() else { return false }
        forgetAccount()
        return true
    }

    func deleteGarden() {
        garden = .empty()
        pendingTasks = []
        diaryDays = []
        photos = []
        weather = nil
        settingsPane = "main"
        persist()
        route = .setupLocation
    }

    func removePlant(_ name: String) {
        updateSpace { space in
            space.plants.removeAll { $0 == name }
        }
    }

    private func accountDeletedOnServer() async -> Bool {
        await refreshExpiredSession()
        guard let session = sessionStore.read(), JournalBridge.isSignedIn(session),
              let token = SessionKt.sessionAccessToken(session: session),
              let api = live.api()
        else {
            return false
        }
        return await Task.detached { api.deleteAccount(accessToken: token) }.value
    }

    private func forgetAccount() {
        sessionStore.clear()
        offlineQueue.restore(stored: [])
        UserDefaults.standard.removeObject(forKey: weatherKey)
        releasedTasks = []
        email = ""
        password = ""
        needsCode = false
        creatingAccount = false
        garden = .empty()
        pendingTasks = []
        diaryDays = []
        photos = []
        weather = nil
        settingsPane = "main"
        persist()
        route = .cover
    }
}
