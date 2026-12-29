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
        openBook(of: session.userId)
        restoring = !garden.setupComplete
        route = openingRoute
        persist()
        Task { await syncAccount() }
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

    func refreshExpiredSession() async {
        guard let session = sessionStore.read(), JournalBridge.isSignedIn(session) else { return }
        guard session.expiresAtEpochMs <= JournalBridge.nowEpochMs(), live.supabase() != nil else { return }
        let renewed = await freshSession()
        if renewed == nil && sessionStore.read() == session {
            sessionStore.clear()
            route = .cover
        }
    }

    /// Answers the held session, renewed when it has expired. Answers nil when it cannot be renewed
    /// now, and leaves the gardener signed in.
    func freshSession() async -> GardenerSession? {
        guard let session = sessionStore.read(), JournalBridge.isSignedIn(session) else { return nil }
        let now = JournalBridge.nowEpochMs()
        guard session.expiresAtEpochMs <= now else { return session }
        guard let client = live.supabase() else { return nil }
        let response = await Task.detached { client.refreshSession(refreshToken: session.refreshToken) }.value
        guard let body = response?.body,
              let renewed = AuthSessionKt.gardenerSessionFrom(
                body: body,
                nowEpochMs: now,
                provider: session.provider
              ),
              sessionStore.read() == session
        else { return nil }
        sessionStore.write(session: renewed)
        return renewed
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
