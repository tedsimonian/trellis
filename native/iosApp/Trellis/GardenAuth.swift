import AuthenticationServices
import CryptoKit
import Foundation
import Shared
import UIKit

enum GardenCoverResult {
    case signedIn(GardenerSession)
    case failed
}

enum GardenAuth {
    static func signInWithGoogle() async -> GardenCoverResult {
        guard let url = publicEnvFromBundle().supabaseUrl,
              publicEnvFromBundle().supabasePublishableKey != nil
        else {
            return .failed
        }
        let verifier = Pkce.verifier()
        let challenge = Pkce.challenge(verifier)
        let address = SessionKt.googleAuthorizeUrl(supabaseUrl: url, codeChallenge: challenge)
        guard let authorize = URL(string: address) else { return .failed }
        do {
            let callback = try await GoogleBrowser.open(authorize)
            guard let code = SessionKt.oauthCodeFrom(callback: callback.absoluteString) else {
                return .failed
            }
            return await exchange(code: code, verifier: verifier)
        } catch {
            return .failed
        }
    }

    private static func exchange(code: String, verifier: String) async -> GardenCoverResult {
        guard let supabaseUrl = publicEnvFromBundle().supabaseUrl,
              let publishableKey = publicEnvFromBundle().supabasePublishableKey
        else {
            return .failed
        }
        let grant = PkceGrantRequest(
            http: HttpCallKt.sharedHttpCall(),
            supabaseUrl: supabaseUrl,
            publishableKey: publishableKey,
            code: code,
            verifier: verifier
        )
        let response = await Task.detached {
            PkceGrant.send(grant)
        }.value
        guard let body = response?.body,
              (response?.status ?? 0) >= httpSuccessMin,
              (response?.status ?? 0) < httpSuccessLimit,
              let session = AuthSessionKt.gardenerSessionFrom(
                body: body,
                nowEpochMs: JournalBridge.nowEpochMs(),
                provider: .google
              )
        else {
            return .failed
        }
        return .signedIn(session)
    }
}

private enum Pkce {
    static func verifier() -> String {
        var bytes = [UInt8](repeating: 0, count: verifierBytes)
        _ = SecRandomCopyBytes(kSecRandomDefault, bytes.count, &bytes)
        return Data(bytes).base64URLEncoded()
    }

    static func challenge(_ verifier: String) -> String {
        let digest = SHA256.hash(data: Data(verifier.utf8))
        return Data(digest).base64URLEncoded()
    }
}

private enum GoogleBrowser {
    @MainActor
    static func open(_ url: URL) async throws -> URL {
        try await withCheckedThrowingContinuation { continuation in
            let answer = SignInAnswer(continuation)
            let session = ASWebAuthenticationSession(
                url: url,
                callbackURLScheme: gardenCallbackScheme
            ) { callback, error in
                if let callback {
                    answer.give(.success(callback))
                } else {
                    answer.give(.failure(error ?? SignInFailure.failed))
                }
            }
            session.presentationContextProvider = PresentationAnchor.shared
            session.prefersEphemeralWebBrowserSession = false
            GoogleBrowser.held = session
            if !session.start() {
                answer.give(.failure(SignInFailure.failed))
            }
        }
    }

    static var held: ASWebAuthenticationSession?
}

private final class SignInAnswer {
    private var continuation: CheckedContinuation<URL, Error>?

    init(_ continuation: CheckedContinuation<URL, Error>) {
        self.continuation = continuation
    }

    /**
     Gives the first answer and ignores any later one. A sign-in that cannot start is reported both by
     `start()` and by the completion handler, and resuming a continuation twice crashes the app.
     */
    func give(_ result: Result<URL, Error>) {
        continuation?.resume(with: result)
        continuation = nil
    }
}

private final class PresentationAnchor: NSObject, ASWebAuthenticationPresentationContextProviding {
    static let shared = PresentationAnchor()

    func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
        UIApplication.shared.connectedScenes
            .compactMap { $0 as? UIWindowScene }
            .flatMap(\.windows)
            .first { $0.isKeyWindow } ?? ASPresentationAnchor()
    }
}

struct PkceGrantRequest {
    let http: HttpCall
    let supabaseUrl: String
    let publishableKey: String
    let code: String
    let verifier: String
}

enum PkceGrant {
    static func send(_ grant: PkceGrantRequest) -> HttpResponse? {
        let payload = ["auth_code": grant.code, "code_verifier": grant.verifier]
        guard let data = try? JSONSerialization.data(withJSONObject: payload),
              let body = String(data: data, encoding: .utf8)
        else {
            return nil
        }
        return grant.http.send(
            request: HttpRequest(
                method: "POST",
                url: joined(grant.supabaseUrl, pkcePath),
                headers: [
                    "apikey": grant.publishableKey,
                    "Authorization": "Bearer \(grant.publishableKey)",
                    "Content-Type": "application/json"
                ],
                body: body,
                timeoutMs: LiveServicesKt.SERVICE_TIMEOUT_MS
            )
        )
    }

    private static func joined(_ base: String, _ path: String) -> String {
        let trimmed = base.hasSuffix("/") ? String(base.dropLast()) : base
        return trimmed + path
    }
}

private extension Data {
    func base64URLEncoded() -> String {
        base64EncodedString()
            .replacingOccurrences(of: "+", with: "-")
            .replacingOccurrences(of: "/", with: "_")
            .replacingOccurrences(of: "=", with: "")
    }
}

private let verifierBytes = 32
private let gardenCallbackScheme = "com.yudaelabs.trellis"
private let pkcePath = "/auth/v1/token?grant_type=pkce"
private let httpSuccessMin: Int32 = 200
private let httpSuccessLimit: Int32 = 300
