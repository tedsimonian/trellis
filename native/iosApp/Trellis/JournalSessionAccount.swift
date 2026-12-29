import Foundation
import Shared

extension JournalSession {
    /**
     Signs in with Google. A tap while a sign-in is open does nothing, because a second Google sheet
     would replace the first one and make it fail.
     */
    func finishGoogle() async {
        guard !signInOpen else { return }
        signInOpen = true
        defer { signInOpen = false }
        switch await GardenAuth.signInWithGoogle() {
        case let .signedIn(session):
            keepSession(session)
        case .failed:
            cover = CoverState(step: cover.step, notice: .signinfailed)
            route = .cover
        }
    }

    func keepSession(_ session: GardenerSession) {
        startCoverOver()
        sessionStore.write(session: session)
        route = openingRoute
        persist()
        Task { await loadAccount() }
    }

    func loadAccount() async {
        guard let session = sessionStore.read(), JournalBridge.isSignedIn(session) else {
            showPending(journal.pendingTasks(day: JournalDayFormat.key(Date())))
            return
        }
        askProductGarden(session)
        if let account = live.gardenAccount(session: session) {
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
        } else {
            showPending(journal.pendingTasks(day: JournalDayFormat.key(Date())))
        }
        persist()
    }

    func askProductGarden(_ session: GardenerSession) {
        guard let token = SessionKt.sessionAccessToken(session: session) else { return }
        _ = live.api()?.readGarden(accessToken: token)
    }

    func refreshExpiredSession() async {
        guard let session = sessionStore.read(), JournalBridge.isSignedIn(session) else { return }
        let now = JournalBridge.nowEpochMs()
        guard session.expiresAtEpochMs <= now, let client = live.supabase() else { return }
        let response = await Task.detached { client.refreshSession(refreshToken: session.refreshToken) }.value
        guard sessionStore.read() == session else { return }
        guard let settled = AuthSessionKt.sessionAfterRefresh(
            held: session,
            response: response,
            nowEpochMs: now
        ) else {
            sessionStore.clear()
            route = .cover
            return
        }
        sessionStore.write(session: settled)
    }

    func restoreHeldSession() async {
        if let held = sessionStore.read(), JournalBridge.isLocal(held) {
            sessionStore.clear()
        }
        guard live.env.supabaseUrl != nil, live.env.supabasePublishableKey != nil else {
            if sessionStore.read() != nil {
                sessionStore.clear()
            }
            return
        }
        await refreshExpiredSession()
    }

    func pingServices() {
        let services = live
        DispatchQueue.global(qos: .utility).async {
            _ = services.connect()
        }
    }
}
