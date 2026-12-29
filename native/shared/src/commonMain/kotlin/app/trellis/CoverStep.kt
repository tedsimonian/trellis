package app.trellis

enum class CoverStep {
    SignIn,
    CreateAccount,
    ForgotPassword,
    ResetSent,
    ConfirmationSent,
    ChoosePassword,
}

enum class CoverNotice {
    SignInFailed,
    LoginMismatch,
    AddressInUse,
    EmailNotSent,
    TryAgain,
    Unreachable,
    AddressNeeded,
    PasswordNeeded,
    PasswordTooWeak,
    PasswordUnchanged,
    LinkSpent,
    SentAgain,
    WaitToSend,
}

data class CoverState(
    val step: CoverStep,
    val notice: CoverNotice?,
)

data class CoverEntry(
    val step: CoverStep,
    val login: EmailLogin,
    val recovered: GardenerSession?,
)

/**
 * Sends what the gardener wrote on this page of the cover. On a page that says an email was sent,
 * it sends that email again.
 */
fun submitCover(
    accounts: EmailAccounts,
    entry: CoverEntry,
    nowEpochMs: Long,
): EmailAnswer =
    when (entry.step) {
        CoverStep.SignIn -> {
            accounts.signIn(entry.login, nowEpochMs)
        }

        CoverStep.CreateAccount, CoverStep.ConfirmationSent -> {
            accounts.createAccount(entry.login, nowEpochMs)
        }

        CoverStep.ForgotPassword, CoverStep.ResetSent -> {
            accounts.askForReset(entry.login.email, nowEpochMs)
        }

        CoverStep.ChoosePassword -> {
            entry.recovered?.let { accounts.saveNewPassword(it, entry.login.password) }
                ?: EmailAnswer(EmailOutcome.LinkSpent, session = null)
        }
    }

/**
 * The cover as it first opens, with nothing to say.
 */
fun openingCover(): CoverState = CoverState(CoverStep.SignIn, notice = null)

/**
 * Names the page and the message that follow an answer about an email account.
 *
 * @param step - the page the gardener was on when they asked
 */
fun coverAfter(
    step: CoverStep,
    outcome: EmailOutcome,
): CoverState =
    when (outcome) {
        EmailOutcome.SignedIn -> openingCover()
        EmailOutcome.ChooseNewPassword -> CoverState(CoverStep.ChoosePassword, notice = null)
        EmailOutcome.LinkSpent, EmailOutcome.NotAnEmailLink -> CoverState(CoverStep.SignIn, CoverNotice.LinkSpent)
        EmailOutcome.ConfirmationSent -> sentState(step, CoverStep.ConfirmationSent)
        EmailOutcome.ResetSent -> sentState(step, CoverStep.ResetSent)
        EmailOutcome.AskedTooSoon -> CoverState(sentStepFrom(step), CoverNotice.WaitToSend)
        else -> CoverState(step, noticeFor(step, outcome))
    }

private fun sentState(
    from: CoverStep,
    sent: CoverStep,
): CoverState = CoverState(sent, if (from == sent) CoverNotice.SentAgain else null)

private fun sentStepFrom(step: CoverStep): CoverStep =
    when (step) {
        CoverStep.ForgotPassword, CoverStep.ResetSent -> CoverStep.ResetSent
        else -> CoverStep.ConfirmationSent
    }

private fun noticeFor(
    step: CoverStep,
    outcome: EmailOutcome,
): CoverNotice =
    when (outcome) {
        EmailOutcome.Unreachable -> CoverNotice.Unreachable
        EmailOutcome.LoginMismatch -> CoverNotice.LoginMismatch
        EmailOutcome.AddressInUse -> CoverNotice.AddressInUse
        EmailOutcome.EmailNotSent -> CoverNotice.EmailNotSent
        EmailOutcome.AddressMissing, EmailOutcome.AddressRefused -> CoverNotice.AddressNeeded
        EmailOutcome.PasswordMissing -> CoverNotice.PasswordNeeded
        EmailOutcome.PasswordTooWeak -> CoverNotice.PasswordTooWeak
        EmailOutcome.PasswordUnchanged -> CoverNotice.PasswordUnchanged
        else -> if (step == CoverStep.SignIn) CoverNotice.SignInFailed else CoverNotice.TryAgain
    }
