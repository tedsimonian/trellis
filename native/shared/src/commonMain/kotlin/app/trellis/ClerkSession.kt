package app.trellis

const val LOCAL_USER_ID = "local-phone"

const val LOCAL_ACCESS_TOKEN = "local"

private const val CLERK_HOLD_DAYS = 7L

private const val HOURS_IN_A_DAY = 24L

private const val MINUTES_IN_AN_HOUR = 60L

private const val SECONDS_IN_A_MINUTE = 60L

private const val MS_IN_A_SECOND = 1000L

const val CLERK_PHONE_HOLD_MS =
    CLERK_HOLD_DAYS * HOURS_IN_A_DAY * MINUTES_IN_AN_HOUR * SECONDS_IN_A_MINUTE * MS_IN_A_SECOND

/**
 * A phone-only session. A Clerk token is never this value.
 */
fun isLocalSession(session: GardenerSession?): Boolean {
    if (session == null) return false
    return session.userId == LOCAL_USER_ID || session.accessToken == LOCAL_ACCESS_TOKEN
}

/**
 * A Clerk sign-in. The access token is the Clerk session JWT the product API verifies.
 */
fun isClerkSession(session: GardenerSession?): Boolean {
    if (session == null) return false
    return !isLocalSession(session)
}

/**
 * The Clerk bearer the product API verifies. A local session has none.
 */
fun clerkAccessToken(session: GardenerSession?): String? {
    if (!isClerkSession(session)) return null
    return session?.accessToken
}

/**
 * Builds the phone session from a Clerk user id and session token. [nowEpochMs] is the phone clock.
 * The refresh field holds the same Clerk token: Clerk refreshes through its own SDK, not through
 * Supabase.
 *
 * @param nowEpochMs - the instant the Clerk session was read
 */
fun clerkGardenerSession(
    userId: String,
    accessToken: String,
    provider: SignInProvider,
    nowEpochMs: Long,
): GardenerSession =
    GardenerSession(
        userId = userId,
        accessToken = accessToken,
        refreshToken = accessToken,
        expiresAtEpochMs = nowEpochMs + CLERK_PHONE_HOLD_MS,
        provider = provider,
    )
