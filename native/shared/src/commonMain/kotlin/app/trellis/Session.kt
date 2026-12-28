package app.trellis

enum class SignInProvider {
    Apple,
    Google,
    Email,
}

data class GardenerSession(
    val userId: String,
    val accessToken: String,
    val refreshToken: String,
    val expiresAtEpochMs: Long,
    val provider: SignInProvider,
)

sealed class SessionState {
    data object SignedOut : SessionState()

    data class SignedIn(
        val session: GardenerSession,
    ) : SessionState()
}

interface SessionStore {
    fun read(): GardenerSession?

    fun write(session: GardenerSession)

    fun clear()
}

class MemorySessionStore : SessionStore {
    private var held: GardenerSession? = null

    override fun read(): GardenerSession? = held

    override fun write(session: GardenerSession) {
        held = session
    }

    override fun clear() {
        held = null
    }
}

/**
 * Reads the session the phone stored. A missing session, or a leftover phone-only session, is
 * signed out.
 */
fun sessionStateFrom(store: SessionStore): SessionState {
    val session = store.read() ?: return SessionState.SignedOut
    if (isLocalSession(session)) return SessionState.SignedOut
    return SessionState.SignedIn(session)
}

/**
 * Names where a gardener lands. Sign-in is first. A signed-in gardener with no saved garden resumes
 * setup. A saved garden opens today.
 */
fun openingDestination(
    session: SessionState,
    setup: SetupDraft,
    gardenSaved: Boolean,
): Destination {
    if (session is SessionState.SignedOut) return Destination.Cover
    if (gardenSaved) return Destination.Today
    return setup.resumeDestination()
}

/**
 * Keeps setup, today, diary, and settings closed while nobody is signed in.
 */
fun destinationAllowed(
    session: SessionState,
    destination: Destination,
): Boolean {
    if (session is SessionState.SignedIn) return true
    return destination is Destination.Cover
}

const val LOCAL_USER_ID = "local-phone"

const val LOCAL_ACCESS_TOKEN = "local"

const val GARDEN_OAUTH_REDIRECT = "com.yudaelabs.trellis://auth/callback"

/**
 * A leftover phone-only session from a build that signed in without Supabase keys.
 */
fun isLocalSession(session: GardenerSession?): Boolean {
    if (session == null) return false
    return session.userId == LOCAL_USER_ID || session.accessToken == LOCAL_ACCESS_TOKEN
}

/**
 * A Supabase sign-in. The access token is the session the product API and garden reads verify.
 */
fun isSignedInSession(session: GardenerSession?): Boolean {
    if (session == null) return false
    return !isLocalSession(session)
}

/**
 * The bearer a signed-in phone sends. A leftover local session has none.
 */
fun sessionAccessToken(session: GardenerSession?): String? {
    if (!isSignedInSession(session)) return null
    return session?.accessToken
}

/**
 * Builds the Google authorize address for this Supabase project. [codeChallenge] is the S256 PKCE
 * challenge for this attempt.
 *
 * @param codeChallenge - the S256 PKCE challenge
 */
fun googleAuthorizeUrl(
    supabaseUrl: String,
    codeChallenge: String,
): String {
    val host = supabaseUrl.trimEnd('/')
    val redirect = urlEncode(GARDEN_OAUTH_REDIRECT)
    return "$host/auth/v1/authorize?provider=google&redirect_to=$redirect" +
        "&code_challenge=$codeChallenge&code_challenge_method=S256"
}

/**
 * Reads the authorization code from a garden OAuth callback, or null when the address is not that
 * callback.
 */
fun oauthCodeFrom(callback: String): String? {
    val marker = "code="
    val start = callback.indexOf(marker)
    if (start < 0) return null
    val rest = callback.substring(start + marker.length)
    val cut = rest.indexOf('&')
    val end = if (cut < 0) rest.length else cut
    val code = rest.substring(0, end)
    return code.ifBlank { null }
}

internal fun urlEncode(value: String): String =
    buildString {
        for (byte in value.encodeToByteArray()) {
            val unsigned = byte.toInt() and BYTE_MASK
            if (unreserved(unsigned)) {
                append(unsigned.toChar())
            } else {
                append('%')
                append(HEX[unsigned shr HEX_SHIFT])
                append(HEX[unsigned and HEX_MASK])
            }
        }
    }

private fun unreserved(unsigned: Int): Boolean {
    val char = unsigned.toChar()
    return char in 'a'..'z' || char in 'A'..'Z' || char in '0'..'9' || char in UNRESERVED_MARKS
}

private const val BYTE_MASK = 0xFF
private const val HEX_SHIFT = 4
private const val HEX_MASK = 0x0F
private const val HEX = "0123456789ABCDEF"
private const val UNRESERVED_MARKS = "-_.~"
