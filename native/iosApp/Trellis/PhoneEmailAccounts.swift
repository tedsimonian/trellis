import Foundation
import Shared

#if DEBUG
private let phoneBuildKind = BuildKind.test
#else
private let phoneBuildKind = BuildKind.shipped
#endif

/**
 Gives the email half of the cover, or nil when this build is Google only.
 */
func phoneEmailAccounts(env: PartialPublicEnv) -> EmailAccounts? {
    guard PublicEnvKt.offersEmailSignIn(env: env, build: phoneBuildKind) else { return nil }
    return EmailAccounts(
        env: env,
        http: HttpCallKt.sharedHttpCall(),
        proofs: KeychainEmailProofs(),
        pkce: PhonePkce()
    )
}

final class PhonePkce: NSObject, PkceMaker {
    func next() -> PkcePair {
        let verifier = Pkce.verifier()
        return PkcePair(verifier: verifier, challenge: Pkce.challenge(verifier))
    }
}

final class KeychainEmailProofs: NSObject, EmailProofStore {
    func read(purpose: EmailPurpose) -> PkcePair? {
        guard let verifier = SecureStore.read(account: account(purpose)) else { return nil }
        return PkcePair(verifier: verifier, challenge: Pkce.challenge(verifier))
    }

    func write(purpose: EmailPurpose, proof: PkcePair) {
        SecureStore.save(proof.verifier, account: account(purpose))
    }

    func clear(purpose: EmailPurpose) {
        SecureStore.delete(account: account(purpose))
    }

    private func account(_ purpose: EmailPurpose) -> String {
        "email-proof-\(purpose.name)"
    }
}
