package app.trellis.android.garden

import android.content.Context
import app.trellis.GardenerSession
import app.trellis.SessionStore
import app.trellis.SignInProvider

private const val SESSION_PREFS = "trellis.session"

class AndroidSessionStore(
    context: Context,
) : SessionStore {
    private val prefs = securePrefs(context, SESSION_PREFS)

    override fun read(): GardenerSession? {
        val userId = prefs.getString("userId", null) ?: return null
        val access = prefs.getString("accessToken", null) ?: return null
        val refresh = prefs.getString("refreshToken", null) ?: return null
        val expires = prefs.getLong("expiresAtEpochMs", 0L)
        val providerName = prefs.getString("provider", null) ?: return null
        val provider = SignInProvider.entries.find { it.name == providerName } ?: return null
        return GardenerSession(userId, access, refresh, expires, provider)
    }

    override fun write(session: GardenerSession) {
        prefs
            .edit()
            .putString("userId", session.userId)
            .putString("accessToken", session.accessToken)
            .putString("refreshToken", session.refreshToken)
            .putLong("expiresAtEpochMs", session.expiresAtEpochMs)
            .putString("provider", session.provider.name)
            .apply()
    }

    override fun clear() {
        prefs.edit().clear().apply()
    }
}
