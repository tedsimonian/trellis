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
        garden = .empty()
        pendingTasks = []
        diaryDays = []
        removeEveryPhoto()
        weather = nil
        settingsPane = "main"
        persist()
        route = .setupLocation
        Task { await sendPhotos() }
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
        garden = .empty()
        pendingTasks = []
        diaryDays = []
        photos = []
        openedPhoto = nil
        photoFolder.keepOnly([])
        weather = nil
        settingsPane = "main"
        persist()
        route = .cover
    }
}
