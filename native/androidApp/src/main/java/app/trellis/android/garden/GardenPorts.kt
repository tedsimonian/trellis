package app.trellis.android.garden

import app.trellis.GardenerSession

enum class SignInOutcome {
    SignedIn,
    Cancelled,
    Failed,
}

interface SignIn {
    fun signIn(
        email: String,
        password: String,
        nowEpochMs: Long,
    ): Pair<SignInOutcome, GardenerSession?>
}
