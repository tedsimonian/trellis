import Foundation
import Shared

enum CoverCopy {
    static let forgotPassword = String(localized: "Forgot password?")
    static let backToSignIn = String(localized: "Back to sign in")
    static let newPassword = String(localized: "New password")

    static func title(_ step: CoverStep) -> String {
        switch step {
        case .forgotPassword: String(localized: "Reset your password")
        case .choosePassword: String(localized: "Choose a new password")
        default: String(localized: "Check your email")
        }
    }

    static func note(_ step: CoverStep, email: String) -> String? {
        let address = email.trimmingCharacters(in: .whitespacesAndNewlines)
        switch step {
        case .forgotPassword:
            return String(localized: "Write your email. We will send you a link to choose a new password.")
        case .resetSent:
            return String(
                localized: """
                If \(address) has an account, a link to choose a new password is on its way. \
                Open it on this phone.
                """
            )
        case .confirmationSent:
            return String(localized: "We sent a link to \(address). Open it on this phone to finish your account.")
        default:
            return nil
        }
    }

    static func action(_ step: CoverStep) -> String {
        switch step {
        case .signIn: JournalCopy.signIn
        case .createAccount: JournalCopy.createAccount
        case .forgotPassword: String(localized: "Send the link")
        case .choosePassword: String(localized: "Save password")
        default: String(localized: "Send it again")
        }
    }

    static func notice(_ notice: CoverNotice) -> String {
        notices[notice] ?? String(localized: "That did not work. Try again.")
    }

    private static let notices: [CoverNotice: String] = [
        .signInFailed: String(localized: "Sign-in did not finish. Try again."),
        .loginMismatch: String(localized: "That email and password do not match."),
        .addressInUse: String(localized: "That email already has an account. Sign in instead."),
        .emailNotSent: String(localized: "We could not send the email. Wait a minute, then try again."),
        .unreachable: String(localized: "No connection. Check your signal, then try again."),
        .addressNeeded: String(localized: "Write your full email address."),
        .passwordNeeded: String(localized: "Write a password."),
        .passwordTooWeak: String(localized: "That password is too easy to guess. Try a longer one."),
        .passwordUnchanged: String(localized: "That is your password now. Choose a different one."),
        .linkSpent: String(localized: "That link no longer works. Sign in, or ask for a new one."),
        .sentAgain: String(localized: "We tried again. It can take a few minutes."),
        .waitToSend: String(localized: "You can send it again in a minute.")
    ]
}
