import Foundation
import Shared

extension JournalSession {
    var offersEmail: Bool { emailAccounts != nil }

    var choosingPassword: Bool { cover.step == CoverStep.choosepassword }

    var creatingAccount: Bool { cover.step == CoverStep.createaccount }

    /**
     Turns to another page of the cover. A reset session nobody finished with is dropped.
     */
    func turnCover(to step: CoverStep) {
        if step == CoverStep.forgotpassword || choosingPassword {
            password = ""
        }
        recovered = nil
        cover = CoverState(step: step, notice: nil)
    }

    /**
     Turns back to a blank first page, so the next person at this phone does not meet the last one's
     email.
     */
    func startCoverOver() {
        email = ""
        password = ""
        turnCover(to: .signin)
    }

    /**
     Sends this page. A second tap waits for the first answer, so it cannot send a second email.
     */
    func submitCover() async {
        guard !askingCover, let accounts = emailAccounts else { return }
        let entry = CoverEntry(
            step: cover.step,
            login: EmailLogin(email: email, password: password),
            recovered: recovered
        )
        await askCover {
            CoverStepKt.submitCover(accounts: accounts, entry: entry, nowEpochMs: JournalBridge.nowEpochMs())
        }
    }

    func openEmailLink(_ link: URL) async {
        guard let accounts = emailAccounts else { return }
        await askCover {
            accounts.openLink(callback: link.absoluteString, nowEpochMs: JournalBridge.nowEpochMs())
        }
    }

    private func askCover(_ request: @escaping () -> EmailAnswer) async {
        askingCover = true
        let answer = await Task.detached { request() }.value
        askingCover = false
        await settleCover(answer)
    }

    private func settleCover(_ answer: EmailAnswer) async {
        cover = CoverStepKt.coverAfter(step: cover.step, outcome: answer.outcome)
        guard let session = answer.session else { return }
        if choosingPassword {
            password = ""
            recovered = session
            return
        }
        keepSession(session)
        if garden.setupComplete {
            await refreshWeather()
        }
    }
}
