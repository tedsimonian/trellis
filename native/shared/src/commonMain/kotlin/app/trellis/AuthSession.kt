package app.trellis

private const val MILLIS_PER_SECOND = 1000L
private const val HTTP_CLIENT_ERROR_MIN = 400
private const val HTTP_SERVER_ERROR_MIN = 500

private val REFUSED_SESSION_CODES =
    setOf(
        "invalid_grant",
        "refresh_token_already_used",
        "refresh_token_not_found",
        "session_expired",
        "session_not_found",
        "user_banned",
        "user_not_found",
        "validation_failed",
    )

/**
 * Reads a Supabase auth token answer into a session. [nowEpochMs] is the phone's clock, because
 * shared Kotlin does not read the wall clock.
 *
 * @param nowEpochMs the instant the token was received
 */
fun gardenerSessionFrom(
    body: String,
    nowEpochMs: Long,
    provider: SignInProvider,
): GardenerSession? {
    val fields = parseJson(body)?.asObject() ?: return null
    val access = fields.stringField("access_token") ?: return null
    val refresh = fields.stringField("refresh_token") ?: return null
    val expiresIn = fields.numberField("expires_in") ?: return null
    val userId = fields.objectField("user")?.stringField("id") ?: return null
    return GardenerSession(
        userId = userId,
        accessToken = access,
        refreshToken = refresh,
        expiresAtEpochMs = nowEpochMs + (expiresIn.toLong() * MILLIS_PER_SECOND),
        provider = provider,
    )
}

/**
 * Settles what the phone holds after it asked Supabase for a new session. No reply, a server error,
 * and a reply that did not come from Supabase Auth all keep [held], so a gardener with no signal
 * stays signed in.
 *
 * @param response the answer to the refresh, or null when the host could not be reached
 * @param nowEpochMs the instant the answer was received
 * @returns the session to hold, or null when Supabase refused it and the phone must sign out
 */
fun sessionAfterRefresh(
    held: GardenerSession,
    response: HttpResponse?,
    nowEpochMs: Long,
): GardenerSession? {
    if (response == null) return held
    if (refusesSession(response)) return null
    return gardenerSessionFrom(response.body, nowEpochMs, held.provider) ?: held
}

/**
 * Reads the refusal code from the reply rather than trusting its status, because a wrong key or a
 * Wi-Fi sign-in page can also answer 401 or 403. Older Auth servers name the code "error".
 */
private fun refusesSession(response: HttpResponse): Boolean {
    if (response.status !in HTTP_CLIENT_ERROR_MIN until HTTP_SERVER_ERROR_MIN) return false
    val fields = parseJson(response.body)?.asObject() ?: return false
    val code = fields.stringField("error_code") ?: fields.stringField("code") ?: fields.stringField("error")
    return code in REFUSED_SESSION_CODES
}
