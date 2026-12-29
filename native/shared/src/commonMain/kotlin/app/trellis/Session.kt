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
 * Reads the session the phone stored. A missing session is signed out.
 */
fun sessionStateFrom(store: SessionStore): SessionState {
    val session = store.read() ?: return SessionState.SignedOut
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
