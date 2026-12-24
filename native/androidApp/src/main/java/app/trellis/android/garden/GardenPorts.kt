package app.trellis.android.garden

import app.trellis.GardenerSession
import app.trellis.SignInProvider

enum class SignInOutcome {
    SignedIn,
    Cancelled,
    Failed,
}

interface SignIn {
    fun signIn(
        provider: SignInProvider,
        nowEpochMs: Long,
    ): Pair<SignInOutcome, GardenerSession?>
}
