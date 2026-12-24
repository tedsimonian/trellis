package app.trellis.android.garden

import app.trellis.GardenerSession

enum class SignInOutcome {
    SignedIn,
    Cancelled,
    Failed,
}

interface SignIn {
    fun finish(attempt: EmailAccountAttempt): Pair<SignInOutcome, GardenerSession?>
}
