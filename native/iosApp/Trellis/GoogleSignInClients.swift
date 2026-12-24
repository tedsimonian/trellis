import Foundation
import GoogleSignIn
import UIKit

enum GoogleSignInClients {
    static func iosClientId() -> String? {
        clientId(fromInfo: "GIDClientID")
            ?? clientId(fromGenerated: "GIDClientID")
    }

    static func webClientId() -> String? {
        clientId(fromInfo: "GIDServerClientID")
            ?? clientId(fromGenerated: "GIDServerClientID")
            ?? publicEnvFromBundle().googleWebClientId
    }

    static func configure() throws {
        guard let iosClientId = iosClientId(), let webClientId = webClientId() else {
            throw SignInFailure.failed
        }
        GIDSignIn.sharedInstance.configuration = GIDConfiguration(
            clientID: iosClientId,
            serverClientID: webClientId
        )
    }

    static func handle(_ url: URL) -> Bool {
        GIDSignIn.sharedInstance.handle(url)
    }

    static func signOut() {
        GIDSignIn.sharedInstance.signOut()
    }

    static func presentingViewController() -> UIViewController? {
        let window = UIApplication.shared.connectedScenes
            .compactMap { $0 as? UIWindowScene }
            .flatMap(\.windows)
            .first { $0.isKeyWindow }
        var controller = window?.rootViewController
        while let presented = controller?.presentedViewController {
            controller = presented
        }
        return controller
    }

    private static func clientId(fromInfo key: String) -> String? {
        usableClientId(Bundle.main.object(forInfoDictionaryKey: key) as? String)
    }

    private static func clientId(fromGenerated key: String) -> String? {
        guard let url = Bundle.main.url(forResource: "GeneratedGoogleSignIn", withExtension: "plist"),
              let loaded = NSDictionary(contentsOf: url) as? [String: String]
        else { return nil }
        return usableClientId(loaded[key])
    }

    private static func usableClientId(_ value: String?) -> String? {
        guard let value, !value.isEmpty, !value.hasPrefix("$("),
              value.hasSuffix(".apps.googleusercontent.com")
        else { return nil }
        return value
    }
}
