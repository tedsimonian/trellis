import ClerkKit
import Foundation
import Shared

enum ClerkCoverResult {
    case signedIn(GardenerSession)
    case needsCode
    case failed
}

@MainActor
enum ClerkGardenAuth {
    static var isConfigured: Bool {
        publicEnvFromBundle().clerkGardenPublishableKey != nil
    }

    static func configureIfNeeded() {
        guard let key = publicEnvFromBundle().clerkGardenPublishableKey else { return }
        Clerk.configure(publishableKey: key)
    }

    static func signInWithGoogle() async -> ClerkCoverResult {
        guard isConfigured else { return .failed }
        do {
            try await Clerk.shared.auth.signInWithOAuth(provider: .google)
            return await signedIn(provider: .google)
        } catch {
            return .failed
        }
    }

    static func signIn(email: String, password: String) async -> ClerkCoverResult {
        guard isConfigured else { return .failed }
        do {
            let signIn = try await Clerk.shared.auth.signInWithPassword(
                identifier: email,
                password: password
            )
            return try await finishPasswordSignIn(signIn)
        } catch {
            return .failed
        }
    }

    static func signUp(email: String, password: String) async -> ClerkCoverResult {
        guard isConfigured else { return .failed }
        return await startSignUp(email: email, password: password)
    }

    static func verifyCode(_ code: String) async -> ClerkCoverResult {
        guard isConfigured, !code.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else {
            return .failed
        }
        do {
            if var signUp = Clerk.shared.auth.currentSignUp {
                signUp = try await signUp.verifyEmailCode(code)
                return signUp.status == .complete ? await signedIn(provider: .email) : .failed
            }
            guard var signIn = Clerk.shared.auth.currentSignIn else { return .failed }
            signIn = try await signIn.verifyMfaCode(code, type: .emailCode)
            return signIn.status == .complete ? await signedIn(provider: .email) : .failed
        } catch {
            return .failed
        }
    }

    static func restoreSession(provider: SignInProvider) async -> GardenerSession? {
        guard isConfigured, Clerk.shared.user != nil else { return nil }
        return await sessionFromClerk(provider: provider)
    }

    static func signOut() async {
        guard isConfigured else { return }
        try? await Clerk.shared.auth.signOut()
    }

    private static func startSignUp(email: String, password: String) async -> ClerkCoverResult {
        do {
            var signUp = try await Clerk.shared.auth.signUp(
                emailAddress: email,
                password: password
            )
            if signUp.status == .complete {
                return await signedIn(provider: .email)
            }
            signUp = try await signUp.sendEmailCode()
            return .needsCode
        } catch {
            return .failed
        }
    }

    private static func finishPasswordSignIn(_ signIn: SignIn) async throws -> ClerkCoverResult {
        switch signIn.status {
        case .complete:
            return await signedIn(provider: .email)
        case .needsClientTrust, .needsSecondFactor:
            _ = try await signIn.sendMfaEmailCode()
            return .needsCode
        default:
            return .failed
        }
    }

    private static func signedIn(provider: SignInProvider) async -> ClerkCoverResult {
        guard let session = await sessionFromClerk(provider: provider) else { return .failed }
        return .signedIn(session)
    }

    private static func sessionFromClerk(provider: SignInProvider) async -> GardenerSession? {
        guard let userId = Clerk.shared.user?.id else { return nil }
        guard let token = try? await Clerk.shared.auth.getToken() else { return nil }
        if token.isEmpty || token == JournalBridge.localToken { return nil }
        return GardenerSession(
            userId: userId,
            accessToken: token,
            refreshToken: token,
            expiresAtEpochMs: JournalBridge.nowEpochMs() + ClerkSessionKt.CLERK_PHONE_HOLD_MS,
            provider: provider
        )
    }
}
