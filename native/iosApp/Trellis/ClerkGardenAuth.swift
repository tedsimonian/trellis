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
        do {
            try await Clerk.shared.auth.signInWithOAuth(provider: .google)
            return signedIn(provider: .google)
        } catch {
            return .failed
        }
    }

    static func signIn(email: String, password: String) async -> ClerkCoverResult {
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
        await startSignUp(email: email, password: password)
    }

    static func verifyCode(_ code: String) async -> ClerkCoverResult {
        do {
            if var signUp = Clerk.shared.auth.currentSignUp {
                signUp = try await signUp.verifyEmailCode(code)
                return signUp.status == .complete ? signedIn(provider: .email) : .failed
            }
            guard var signIn = Clerk.shared.auth.currentSignIn else { return .failed }
            signIn = try await signIn.verifyMfaCode(code, type: .emailCode)
            return signIn.status == .complete ? signedIn(provider: .email) : .failed
        } catch {
            return .failed
        }
    }

    static func signOut() async {
        try? await Clerk.shared.auth.signOut()
    }

    private static func startSignUp(email: String, password: String) async -> ClerkCoverResult {
        do {
            var signUp = try await Clerk.shared.auth.signUp(
                emailAddress: email,
                password: password
            )
            if signUp.status == .complete {
                return signedIn(provider: .email)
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
            return signedIn(provider: .email)
        case .needsClientTrust, .needsSecondFactor:
            _ = try await signIn.sendMfaEmailCode()
            return .needsCode
        default:
            return .failed
        }
    }

    private static func signedIn(provider: SignInProvider) -> ClerkCoverResult {
        guard let userId = Clerk.shared.user?.id else { return .failed }
        return .signedIn(
            JournalBridge.clerkSession(
                userId: userId,
                provider: provider,
                nowEpochMs: JournalBridge.nowEpochMs()
            )
        )
    }
}
