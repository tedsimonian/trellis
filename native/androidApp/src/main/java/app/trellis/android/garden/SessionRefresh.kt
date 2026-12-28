package app.trellis.android.garden

import app.trellis.GardenerSession
import app.trellis.LiveServices
import app.trellis.gardenerSessionFrom
import app.trellis.isLocalSession

/**
 * Refreshes a held Supabase session when it has expired. Answers null when the phone should sign
 * out.
 *
 * @param nowEpochMs - the phone clock
 */
fun refreshHeldSession(
    services: LiveServices,
    session: GardenerSession,
    nowEpochMs: Long,
): GardenerSession? {
    if (isLocalSession(session)) return null
    if (session.expiresAtEpochMs > nowEpochMs) return session
    val client = services.supabase() ?: return null
    val response = client.refreshSession(session.refreshToken) ?: return null
    return gardenerSessionFrom(response.body, nowEpochMs, session.provider)
}
