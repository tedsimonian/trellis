package app.trellis

private const val MILLIS_PER_SECOND = 1000L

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
