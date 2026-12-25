package app.trellis

private const val GOOGLE_CLIENT_ID_SUFFIX = ".apps.googleusercontent.com"

private const val SUPABASE_PUBLISHABLE_KEY_PREFIX = "sb_publishable_"

private const val POSTHOG_PROJECT_KEY_PREFIX = "phc_"

private const val APPLE_SIGN_IN_ENABLED = "enabled"

private const val CLERK_TEST_PUBLISHABLE_KEY_PREFIX = "pk_test_"

private const val CLERK_LIVE_PUBLISHABLE_KEY_PREFIX = "pk_live_"

val PUBLIC_ENV_KEYS: List<String> =
    listOf(
        "SUPABASE_URL",
        "SUPABASE_PUBLISHABLE_KEY",
        "GOOGLE_WEB_CLIENT_ID",
        "GOOGLE_ANDROID_CLIENT_ID",
        "APPLE_SIGN_IN",
        "POSTHOG_KEY",
        "POSTHOG_HOST",
        "ENGINE_URL",
        "API_URL",
        "SENTRY_DSN",
        "CLERK_GARDEN_PUBLISHABLE_KEY",
    )

data class PartialPublicEnv(
    val supabaseUrl: String? = null,
    val supabasePublishableKey: String? = null,
    val googleWebClientId: String? = null,
    val googleAndroidClientId: String? = null,
    val appleSignIn: String? = null,
    val posthogKey: String? = null,
    val posthogHost: String? = null,
    val engineUrl: String? = null,
    val apiUrl: String? = null,
    val sentryDsn: String? = null,
    val clerkGardenPublishableKey: String? = null,
) {
    /**
     * Builds an env with every public value absent, without relying on default arguments.
     */
    constructor() : this(
        supabaseUrl = null,
        supabasePublishableKey = null,
        googleWebClientId = null,
        googleAndroidClientId = null,
        appleSignIn = null,
        posthogKey = null,
        posthogHost = null,
        engineUrl = null,
        apiUrl = null,
        sentryDsn = null,
        clerkGardenPublishableKey = null,
    )
}

/**
 * Answers an env with every public value absent, for a caller that cannot use Kotlin default
 * arguments.
 */
fun emptyPartialPublicEnv(): PartialPublicEnv = PartialPublicEnv()

/**
 * Reads the public values a client may carry. A missing key is absent. An empty or malformed value
 * fails, the same way the current app contract does.
 *
 * @param origin where the values were read, named in the failure
 */
@Throws(IllegalArgumentException::class)
fun readPartialPublicEnv(
    source: Map<String, String?>,
    origin: String,
): PartialPublicEnv {
    val problems = mutableListOf<String>()
    val env = partialPublicEnvFrom(source, problems)
    if (problems.isNotEmpty()) {
        throw IllegalArgumentException(
            "Invalid Trellis app environment from $origin:\n${problems.joinToString("\n")}",
        )
    }
    return env
}

private fun partialPublicEnvFrom(
    source: Map<String, String?>,
    problems: MutableList<String>,
): PartialPublicEnv {
    val values = PUBLIC_ENV_KEYS.associateWith { key -> source[key] }
    return PartialPublicEnv(
        supabaseUrl = urlValue(values["SUPABASE_URL"], "SUPABASE_URL", problems),
        supabasePublishableKey =
            prefixedValue(
                values["SUPABASE_PUBLISHABLE_KEY"],
                "SUPABASE_PUBLISHABLE_KEY",
                SUPABASE_PUBLISHABLE_KEY_PREFIX,
                problems,
            ),
        googleWebClientId =
            suffixedValue(
                values["GOOGLE_WEB_CLIENT_ID"],
                "GOOGLE_WEB_CLIENT_ID",
                GOOGLE_CLIENT_ID_SUFFIX,
                problems,
            ),
        googleAndroidClientId =
            suffixedValue(
                values["GOOGLE_ANDROID_CLIENT_ID"],
                "GOOGLE_ANDROID_CLIENT_ID",
                GOOGLE_CLIENT_ID_SUFFIX,
                problems,
            ),
        appleSignIn =
            literalValue(
                values["APPLE_SIGN_IN"],
                "APPLE_SIGN_IN",
                APPLE_SIGN_IN_ENABLED,
                problems,
            ),
        posthogKey =
            prefixedValue(
                values["POSTHOG_KEY"],
                "POSTHOG_KEY",
                POSTHOG_PROJECT_KEY_PREFIX,
                problems,
            ),
        posthogHost = urlValue(values["POSTHOG_HOST"], "POSTHOG_HOST", problems),
        engineUrl = urlValue(values["ENGINE_URL"], "ENGINE_URL", problems),
        apiUrl = urlValue(values["API_URL"], "API_URL", problems),
        sentryDsn = sentryDsnValue(values["SENTRY_DSN"], problems),
        clerkGardenPublishableKey =
            clerkPublishableValue(
                values["CLERK_GARDEN_PUBLISHABLE_KEY"],
                problems,
            ),
    )
}

/**
 * Keeps only the public keys from a parsed env file or process map, so a secret key never reaches
 * the native shell.
 */
fun publicEnvSource(source: Map<String, String?>): Map<String, String?> = PUBLIC_ENV_KEYS.associateWith { key -> source[key] }

/**
 * Parses a repository env file. Comments and blank lines are skipped. The file is never treated as
 * a place to load server secrets into the process.
 */
fun parseEnvFile(text: String): Map<String, String> {
    val parsed = linkedMapOf<String, String>()
    for (rawLine in text.lineSequence()) {
        val line = rawLine.trim()
        if (line.isEmpty() || line.startsWith("#")) continue
        val separator = line.indexOf('=')
        if (separator <= 0) continue
        val key = line.substring(0, separator).trim()
        val value = unquote(line.substring(separator + 1).trim())
        parsed[key] = value
    }
    return parsed
}

private fun urlValue(
    value: String?,
    key: String,
    problems: MutableList<String>,
): String? {
    if (value == null) return null
    if (!looksLikeUrl(value)) {
        problems += "$key must be a URL"
        return null
    }
    return value
}

private fun clerkPublishableValue(
    value: String?,
    problems: MutableList<String>,
): String? {
    if (value == null) return null
    if (value.startsWith(CLERK_TEST_PUBLISHABLE_KEY_PREFIX) ||
        value.startsWith(CLERK_LIVE_PUBLISHABLE_KEY_PREFIX)
    ) {
        return value
    }
    problems += "CLERK_GARDEN_PUBLISHABLE_KEY must start with pk_test_ or pk_live_"
    return null
}

private fun prefixedValue(
    value: String?,
    key: String,
    prefix: String,
    problems: MutableList<String>,
): String? {
    if (value == null) return null
    if (!value.startsWith(prefix)) {
        problems += "$key must start with $prefix"
        return null
    }
    return value
}

private fun suffixedValue(
    value: String?,
    key: String,
    suffix: String,
    problems: MutableList<String>,
): String? {
    if (value == null) return null
    if (!value.endsWith(suffix)) {
        problems += "$key must end with $suffix"
        return null
    }
    return value
}

private fun literalValue(
    value: String?,
    key: String,
    expected: String,
    problems: MutableList<String>,
): String? {
    if (value == null) return null
    if (value != expected) {
        problems += "$key must be $expected"
        return null
    }
    return value
}

private fun sentryDsnValue(
    value: String?,
    problems: MutableList<String>,
): String? {
    if (value == null) return null
    if (!looksLikeUrl(value) || !value.contains('@')) {
        problems += "SENTRY_DSN must be a URL that names a public key"
        return null
    }
    return value
}

private fun looksLikeUrl(value: String): Boolean {
    val separator = "://"
    val schemeEnd = value.indexOf(separator)
    if (schemeEnd <= 0) return false
    val scheme = value.substring(0, schemeEnd)
    if (scheme != "https" && scheme != "http") return false
    val rest = value.substring(schemeEnd + separator.length)
    return rest.isNotEmpty() && !rest.startsWith("/") && !value.contains(' ')
}

private fun unquote(value: String): String {
    if (value.length >= 2) {
        val first = value.first()
        val last = value.last()
        if ((first == '"' && last == '"') || (first == '\'' && last == '\'')) {
            return value.substring(1, value.length - 1)
        }
    }
    return value
}
