import Foundation

extension JournalSession {
    func signInWithGoogle() {
        if usesClerk {
            Task { await finishClerkGoogle() }
            return
        }
        signInFailed = true
        route = .cover
    }

    func deleteAccount() {
        if let session = sessionStore.read(), !JournalBridge.isLocal(session) {
            _ = live.engine()?.deleteSignInIdentity(accessToken: session.accessToken)
        }
        sessionStore.clear()
        password = ""
        garden = .empty()
        pendingTasks = []
        diaryDays = []
        photos = []
        weather = nil
        settingsPane = "main"
        persist()
        route = .cover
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
}
