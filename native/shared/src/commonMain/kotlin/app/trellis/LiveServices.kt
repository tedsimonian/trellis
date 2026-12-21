package app.trellis

const val PROBE_TIMEOUT_MS = 4000

const val SERVICE_TIMEOUT_MS = 10_000

enum class ServiceState {
    Unconfigured,
    Reachable,
    Unreachable,
    Uncalled,
}

data class ServiceStatus(
    val name: String,
    val state: ServiceState,
    val detail: String,
)

data class ConnectionReport(
    val supabase: ServiceStatus,
    val engine: ServiceStatus,
    val posthog: ServiceStatus,
) {
    fun lines(): List<String> = listOf(supabase.detail, engine.detail, posthog.detail)
}

class SupabaseClient(
    private val url: String,
    private val publishableKey: String?,
    private val http: HttpCall,
) {
    /**
     * Asks whether the project host answers at all. Any status counts, the same probe the current
     * app uses, and it needs no key.
     */
    fun probe(): ServiceState {
        val answer = http.send(HttpRequest(method = "HEAD", url = url, timeoutMs = PROBE_TIMEOUT_MS))
        return if (answer == null) ServiceState.Unreachable else ServiceState.Reachable
    }

    /**
     * Reads a PostgREST path. Answers null and sends nothing when this build has no publishable key
     * or no signed-in session.
     *
     * @param accessToken the gardener's session, or null when nobody is signed in
     */
    fun restGet(
        path: String,
        accessToken: String?,
    ): HttpResponse? {
        val key = publishableKey ?: return null
        val token = accessToken ?: return null
        return http.send(
            HttpRequest(
                method = "GET",
                url = joinUrl(url, path),
                headers =
                    mapOf(
                        "apikey" to key,
                        "Authorization" to "Bearer $token",
                    ),
                timeoutMs = SERVICE_TIMEOUT_MS,
            ),
        )
    }
}

class EngineClient(
    private val url: String,
    private val http: HttpCall,
) {
    /**
     * Asks whether the engine host answers. The public page needs no secret.
     */
    fun probe(): ServiceState {
        val answer = http.send(HttpRequest(method = "GET", url = url, timeoutMs = PROBE_TIMEOUT_MS))
        return if (answer == null) ServiceState.Unreachable else ServiceState.Reachable
    }

    /**
     * Deletes the sign-in identity. Answers null and sends nothing without an engine session token,
     * because that route refuses an unsigned call.
     */
    fun deleteSignInIdentity(accessToken: String?): HttpResponse? {
        val token = accessToken ?: return null
        return http.send(
            HttpRequest(
                method = "DELETE",
                url = joinUrl(url, "/api/identity"),
                headers = mapOf("Authorization" to "Bearer $token"),
                timeoutMs = SERVICE_TIMEOUT_MS,
            ),
        )
    }
}

class PostHogClient(
    private val key: String,
    private val host: String,
    private val http: HttpCall,
) {
    /**
     * Sends one capture batch. The shell does not call this until it has a product event to record.
     */
    fun capture(body: String): HttpResponse? =
        http.send(
            HttpRequest(
                method = "POST",
                url = joinUrl(host, "/batch/"),
                headers = mapOf("Content-Type" to "application/json"),
                body = body,
                timeoutMs = SERVICE_TIMEOUT_MS,
            ),
        )

    fun captureBody(eventJson: String): String = """{"api_key":${jsonString(key)},"batch":[$eventJson]}"""
}

class LiveServices(
    val env: PartialPublicEnv,
    private val http: HttpCall,
) {
    fun supabase(): SupabaseClient? {
        val url = env.supabaseUrl ?: return null
        return SupabaseClient(url, env.supabasePublishableKey, http)
    }

    fun engine(): EngineClient? {
        val url = env.engineUrl ?: return null
        return EngineClient(url, http)
    }

    fun posthog(): PostHogClient? {
        val key = env.posthogKey ?: return null
        val host = env.posthogHost ?: return null
        return PostHogClient(key, host.trimEnd('/'), http)
    }

    /**
     * Opens only the live paths this build can reach. A path that needs a missing key or session is
     * left uncalled.
     */
    fun connect(): ConnectionReport =
        ConnectionReport(
            supabase = connectSupabase(),
            engine = connectEngine(),
            posthog = connectPostHog(),
        )

    private fun connectSupabase(): ServiceStatus {
        val client = supabase()
        if (client == null) {
            return ServiceStatus(
                name = "Supabase",
                state = ServiceState.Unconfigured,
                detail = "Supabase is not configured on this build.",
            )
        }
        val state = client.probe()
        val keyMissing = env.supabasePublishableKey == null
        val detail =
            when {
                state == ServiceState.Unreachable -> "Supabase did not answer."
                keyMissing -> "Supabase answered. Garden reads wait for a publishable key."
                else -> "Supabase answered. Garden reads wait for a signed-in session."
            }
        return ServiceStatus(name = "Supabase", state = state, detail = detail)
    }

    private fun connectEngine(): ServiceStatus {
        val client = engine()
        if (client == null) {
            return ServiceStatus(
                name = "Engine",
                state = ServiceState.Unconfigured,
                detail = "The engine is not configured on this build.",
            )
        }
        val state = client.probe()
        val detail =
            if (state == ServiceState.Reachable) {
                "The engine answered. Account deletion waits for a signed-in session."
            } else {
                "The engine did not answer."
            }
        return ServiceStatus(name = "Engine", state = state, detail = detail)
    }

    private fun connectPostHog(): ServiceStatus {
        if (env.posthogKey == null || env.posthogHost == null) {
            return ServiceStatus(
                name = "PostHog",
                state = ServiceState.Unconfigured,
                detail = "PostHog is not measuring on this build.",
            )
        }
        return ServiceStatus(
            name = "PostHog",
            state = ServiceState.Uncalled,
            detail = "PostHog is configured. Capture waits for a product event.",
        )
    }
}

internal fun joinUrl(
    base: String,
    path: String,
): String {
    val trimmedBase = base.trimEnd('/')
    val trimmedPath = if (path.startsWith("/")) path else "/$path"
    return trimmedBase + trimmedPath
}

internal fun jsonString(value: String): String {
    val escaped = value.replace("\\", "\\\\").replace("\"", "\\\"")
    return "\"$escaped\""
}
