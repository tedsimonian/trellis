import Foundation
import Shared

extension JournalSession {
    func finishEmailAccount(_ action: EmailAccountAction) async {
        let trimmedEmail = email.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmedEmail.isEmpty, !password.isEmpty else {
            signInFailed = true
            route = .cover
            return
        }
        guard let session = await exchangeEmail(action, email: trimmedEmail, password: password) else {
            signInFailed = true
            route = .cover
            return
        }
        keepSession(session)
        if garden.setupComplete {
            await refreshWeather()
        }
    }

    func finishGoogle() async {
        switch await GardenAuth.signInWithGoogle() {
        case let .signedIn(session):
            keepSession(session)
        case .failed:
            signInFailed = true
            route = .cover
        }
    }

    func keepSession(_ session: GardenerSession) {
        signInFailed = false
        needsCode = false
        sessionStore.write(session: session)
        password = ""
        route = openingRoute
        persist()
        Task { await loadAccount() }
    }

    func exchangeEmail(
        _ action: EmailAccountAction,
        email: String,
        password: String
    ) async -> GardenerSession? {
        let now = JournalBridge.nowEpochMs()
        guard let supabaseUrl = live.env.supabaseUrl,
              let publishableKey = live.env.supabasePublishableKey
        else {
            return nil
        }
        let path = action == .createAccount ? emailSignupPath : emailPasswordPath
        let http = HttpCallKt.sharedHttpCall()
        let grant = EmailPasswordGrantRequest(
            http: http,
            supabaseUrl: supabaseUrl,
            publishableKey: publishableKey,
            path: path,
            email: email,
            password: password
        )
        let response = await Task.detached {
            EmailPasswordGrant.send(grant)
        }.value
        guard let body = response?.body,
              (response?.status ?? 0) >= httpSuccessMin,
              (response?.status ?? 0) < httpSuccessLimit
        else {
            return nil
        }
        return AuthSessionKt.gardenerSessionFrom(body: body, nowEpochMs: now, provider: .email)
    }

    func loadAccount() async {
        guard let session = sessionStore.read(), JournalBridge.isSignedIn(session) else {
            pendingTasks = JournalBridge.withoutSampleCards(pendingTasks)
            return
        }
        askProductGarden(session)
        if let account = live.gardenAccount(session: session) {
            await readHeldGarden(account)
        }
        pendingTasks = JournalBridge.withoutSampleCards(pendingTasks)
        persist()
        await sendPhotos()
    }

    func readHeldGarden(_ account: GardenAccount) async {
        let read = await Task.detached { account.readGarden() }.value
        if read is GardenRead.Held {
            garden.setupComplete = true
        }
        let tasks = await Task.detached { account.readReleasedTasks() }.value ?? []
        if !tasks.isEmpty {
            showPending(tasks)
        }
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

    /**
     The signed-in session, refreshed once it has run out. Answers nil while no session in date can be
     had.
     */
    func freshSession() async -> GardenerSession? {
        await refreshExpiredSession()
        guard let held = sessionStore.read(), JournalBridge.isSignedIn(held) else { return nil }
        return held.expiresAtEpochMs > JournalBridge.nowEpochMs() ? held : nil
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

enum EmailAccountAction {
    case signIn
    case createAccount
}

private let emailPasswordPath = "/auth/v1/token?grant_type=password"
private let emailSignupPath = "/auth/v1/signup"
private let httpSuccessMin: Int32 = 200
private let httpSuccessLimit: Int32 = 300
