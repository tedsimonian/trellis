package app.trellis.android.garden

import app.trellis.GardenerSession
import app.trellis.SignInProvider

private const val LOCAL_SESSION_MS = 86_400_000L

class LocalSignIn : SignIn {
    override fun signIn(
        provider: SignInProvider,
        nowEpochMs: Long,
    ): Pair<SignInOutcome, GardenerSession?> =
        SignInOutcome.SignedIn to
            GardenerSession(
                userId = "local-${provider.name.lowercase()}",
                accessToken = "local",
                refreshToken = "local",
                expiresAtEpochMs = nowEpochMs + LOCAL_SESSION_MS,
                provider = provider,
            )
}

fun isLocalSession(session: GardenerSession?): Boolean =
    session?.accessToken == "local"
