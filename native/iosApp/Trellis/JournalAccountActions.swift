import Foundation

extension JournalSession {
    func signInWithGoogle() {
        signInFailed = true
        route = .cover
    }

    func showCreateAccount() {
        creatingAccount = true
        signInFailed = false
    }

    func showSignIn() {
        creatingAccount = false
        signInFailed = false
    }

    func deleteAccount() {
        if let session = sessionStore.read(), !JournalBridge.isLocal(session) {
            _ = live.engine()?.deleteSignInIdentity(accessToken: session.accessToken)
        }
        sessionStore.clear()
        password = ""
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
