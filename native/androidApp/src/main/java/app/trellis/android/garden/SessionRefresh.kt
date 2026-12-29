package app.trellis.android.garden

import app.trellis.GardenerSession
import app.trellis.LiveServices
import app.trellis.isLocalSession
import app.trellis.sessionAfterRefresh

/**
 * Refreshes a held Supabase session when it has expired. Keeps the held one when Supabase cannot be
 * reached. Answers null when the phone should sign out.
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
    if (services.env.supabasePublishableKey == null) return null
    val client = services.supabase() ?: return null
    return sessionAfterRefresh(session, client.refreshSession(session.refreshToken), nowEpochMs)
}
