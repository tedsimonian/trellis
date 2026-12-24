package app.trellis.android.garden

import app.trellis.GardenerSession
import app.trellis.SignInProvider

private const val LOCAL_SESSION_MS = 86_400_000L

class LocalSignIn : SignIn {
    override fun signIn(
        email: String,
        password: String,
        nowEpochMs: Long,
    ): Pair<SignInOutcome, GardenerSession?> {
        val address = email.trim()
        if (!looksLikeEmail(address) || password.isEmpty()) {
            return SignInOutcome.Failed to null
        }
        return SignInOutcome.SignedIn to
            GardenerSession(
                userId = "local-$address",
                accessToken = "local",
                refreshToken = "local",
                expiresAtEpochMs = nowEpochMs + LOCAL_SESSION_MS,
                provider = SignInProvider.Email,
            )
    }
}

fun isLocalSession(session: GardenerSession?): Boolean = session?.accessToken == "local"

/**
 * Tells whether an address has a name, an at sign, and a domain.
 */
fun looksLikeEmail(email: String): Boolean {
    val at = email.indexOf('@')
    if (at <= 0 || at != email.lastIndexOf('@')) return false
    val domain = email.substring(at + 1)
    return domain.contains('.') && !domain.startsWith('.') && !domain.endsWith('.')
}
