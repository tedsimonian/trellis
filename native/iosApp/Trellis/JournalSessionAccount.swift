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
        if usesClerk {
            await finishClerkEmail(action, email: trimmedEmail, password: password)
            return
        }
        guard let session = await exchangeEmail(action, email: trimmedEmail, password: password) else {
            signInFailed = true
            route = .cover
            return
        }
        signInFailed = false
        sessionStore.write(session: session)
        password = ""
        await loadAccount()
        route = openingRoute
        persist()
        if garden.setupComplete {
            await refreshWeather()
        }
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
            return JournalBridge.localSession(provider: .email, nowEpochMs: now)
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

    func finishClerkGoogle() async {
        applyClerk(await ClerkGardenAuth.signInWithGoogle())
    }

    func finishClerkEmail(
        _ action: EmailAccountAction,
        email: String,
        password: String
    ) async {
        let result =
            action == .createAccount
            ? await ClerkGardenAuth.signUp(email: email, password: password)
            : await ClerkGardenAuth.signIn(email: email, password: password)
        applyClerk(result)
    }

    func applyClerk(_ result: ClerkCoverResult) {
        switch result {
        case let .signedIn(session):
            signInFailed = false
            needsCode = false
            sessionStore.write(session: session)
            password = ""
            route = openingRoute
            persist()
        case .needsCode:
            signInFailed = false
            needsCode = true
        case .failed:
            signInFailed = true
            route = .cover
        }
    }

    func loadAccount() async {
        guard let session = sessionStore.read(), !JournalBridge.isLocal(session),
              let account = live.gardenAccount(session: session)
        else {
            showPending(journal.pendingTasks(day: JournalDayFormat.key(Date())))
            return
        }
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
        persist()
    }

    func refreshExpiredSession() async {
        guard let session = sessionStore.read(), !JournalBridge.isLocal(session) else { return }
        let now = JournalBridge.nowEpochMs()
        guard session.expiresAtEpochMs <= now, let client = live.supabase() else { return }
        let response = await Task.detached { client.refreshSession(refreshToken: session.refreshToken) }.value
        guard let body = response?.body,
              let refreshed = AuthSessionKt.gardenerSessionFrom(
                body: body,
                nowEpochMs: now,
                provider: session.provider
              )
        else {
            sessionStore.clear()
            route = .cover
            return
        }
        sessionStore.write(session: refreshed)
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
