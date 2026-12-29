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
        waitForAccount()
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

    /// Answers the held session, renewed when it has expired. No signal keeps the gardener signed
    /// in. A refusal signs them out.
    func freshSession() async -> GardenerSession? {
        guard let held = sessionStore.read(), JournalBridge.isSignedIn(held) else { return nil }
        guard held.expiresAtEpochMs <= JournalBridge.nowEpochMs() else { return held }
        guard let client = live.supabase() else { return nil }
        let response = await Task.detached { client.refreshSession(refreshToken: held.refreshToken) }.value
        guard sessionStore.read() == held else { return nil }
        let settled = AuthSessionKt.sessionAfterRefresh(
            held: held,
            response: response,
            nowEpochMs: JournalBridge.nowEpochMs()
        )
        guard let settled else {
            await finishSignOut()
            return nil
        }
        if settled != held {
            sessionStore.write(session: settled)
        }
        return settled
    }

    func dropUnusableSession() {
        guard let held = sessionStore.read() else { return }
        let canSignIn = live.env.supabaseUrl != nil && live.env.supabasePublishableKey != nil
        if JournalBridge.isLocal(held) || !canSignIn {
            sessionStore.clear()
        }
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
