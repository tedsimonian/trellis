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
        await finishClerkEmail(action, email: trimmedEmail, password: password)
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
            keepClerkSession(session)
        case .needsCode:
            signInFailed = false
            needsCode = true
        case .failed:
            signInFailed = true
            route = .cover
        }
    }

    func keepClerkSession(_ session: GardenerSession) {
        signInFailed = false
        needsCode = false
        sessionStore.write(session: session)
        password = ""
        route = openingRoute
        persist()
        Task { await loadAccount() }
    }

    func loadAccount() async {
        guard let session = sessionStore.read(), JournalBridge.isClerk(session) else {
            showPending(journal.pendingTasks(day: JournalDayFormat.key(Date())))
            return
        }
        askProductGarden(session)
        showPending(journal.pendingTasks(day: JournalDayFormat.key(Date())))
        persist()
    }

    func askProductGarden(_ session: GardenerSession) {
        guard let token = ClerkSessionKt.clerkAccessToken(session: session) else { return }
        _ = live.api()?.readGarden(accessToken: token)
    }

    func refreshExpiredSession() async {
        guard let session = sessionStore.read(), JournalBridge.isClerk(session) else { return }
        let restored = await ClerkGardenAuth.restoreSession(provider: session.provider)
        if let restored {
            sessionStore.write(session: restored)
            return
        }
        sessionStore.clear()
        route = .cover
    }

    func restoreClerkSession() async {
        if let held = sessionStore.read(), JournalBridge.isLocal(held) {
            sessionStore.clear()
        }
        guard ClerkGardenAuth.isConfigured else {
            if sessionStore.read() != nil {
                sessionStore.clear()
            }
            return
        }
        let held = sessionStore.read()
        let restored = await ClerkGardenAuth.restoreSession(provider: held?.provider ?? .email)
        if let restored {
            sessionStore.write(session: restored)
            return
        }
        if held != nil {
            sessionStore.clear()
        }
    }

    func pingServices() {
        let services = live
        let distinctId = sessionStore.read()?.userId ?? "ios-unsigned"
        let version = iosRelease()
        DispatchQueue.global(qos: .utility).async {
            if let version {
                _ = services.recordProductEvent(
                    event: "app_opened",
                    distinctId: distinctId,
                    appVersion: version,
                    extra: ["surface": "ios"]
                )
            }
            _ = services.connect()
        }
    }
}

enum EmailAccountAction {
    case signIn
    case createAccount
}
