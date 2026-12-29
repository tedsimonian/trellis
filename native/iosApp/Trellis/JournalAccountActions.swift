import Foundation
import Shared

extension JournalSession {
    func signInWithGoogle() {
        Task { await finishClerkGoogle() }
    }

    func signOut() {
        Task { await finishSignOut() }
    }

    func finishSignOut() async {
        await ClerkGardenAuth.signOut()
        sessionStore.clear()
        password = ""
        needsCode = false
        creatingAccount = false
        signInFailed = false
        settingsPane = "main"
        route = .cover
        clearReleasedReminders()
    }

    func deleteAccount() {
        Task { await finishDeleteAccount() }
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

    private func finishDeleteAccount() async {
        if let session = sessionStore.read(),
           let token = ClerkSessionKt.clerkAccessToken(session: session) {
            _ = live.api()?.deleteAccount(accessToken: token)
        }
        await ClerkGardenAuth.signOut()
        sessionStore.clear()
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
        clearReleasedReminders()
    }

    private func clearReleasedReminders() {
        releasedTasks = []
        pendingTasks = []
        pendingDay = ""
        TaskNotice.cancel()
    }
}
