package app.trellis

const val PROBE_TIMEOUT_MS = 4000

const val SERVICE_TIMEOUT_MS = 10_000

private const val HTTP_OK = 200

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
    val api: ServiceStatus,
) {
    fun lines(): List<String> = listOf(supabase.detail, engine.detail, posthog.detail, api.detail)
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
                headers = supabaseHeaders(key, token),
                timeoutMs = SERVICE_TIMEOUT_MS,
            ),
        )
    }

    /**
     * Posts JSON to a PostgREST path. Answers null and sends nothing without a publishable key or a
     * signed-in session.
     */
    fun restPost(
        path: String,
        body: String,
        accessToken: String?,
    ): HttpResponse? {
        val key = publishableKey ?: return null
        val token = accessToken ?: return null
        return http.send(
            HttpRequest(
                method = "POST",
                url = joinUrl(url, path),
                headers = supabaseHeaders(key, token) + jsonContentHeader(),
                body = body,
                timeoutMs = SERVICE_TIMEOUT_MS,
            ),
        )
    }

    /**
     * Calls a PostgREST RPC. The caller decides whether a failed call may be sent again.
     *
     * @param accessToken the gardener's session, or null when nobody is signed in
     */
    fun rpc(
        name: String,
        body: String,
        accessToken: String?,
    ): HttpResponse? = restPost("/rest/v1/rpc/$name", body, accessToken)

    /**
     * Calls a garden-minting RPC once. Never retry this: a retried timeout gives the gardener two
     * beds.
     */
    fun rpcOnce(
        name: String,
        body: String,
        accessToken: String?,
    ): HttpResponse? = rpc(name, body, accessToken)

    /**
     * Turns an Apple or Google id token into a Supabase session. Answers null when this build has no
     * publishable key, or when the host cannot be reached.
     */
    fun signInWithIdToken(
        provider: SignInProvider,
        idToken: String,
    ): HttpResponse? {
        val key = publishableKey ?: return null
        val body =
            encodeJson(
                jsonObject(
                    mapOf(
                        "provider" to jsonStringValue(providerName(provider)),
                        "id_token" to jsonStringValue(idToken),
                    ),
                ),
            )
        return http.send(
            HttpRequest(
                method = "POST",
                url = joinUrl(url, "/auth/v1/token?grant_type=id_token"),
                headers = supabaseHeaders(key, key) + jsonContentHeader(),
                body = body,
                timeoutMs = SERVICE_TIMEOUT_MS,
            ),
        )
    }

    /**
     * Asks for a new access token from a refresh token. Answers null without a publishable key.
     */
    fun refreshSession(refreshToken: String): HttpResponse? {
        val key = publishableKey ?: return null
        val body =
            encodeJson(
                jsonObject(
                    mapOf("refresh_token" to jsonStringValue(refreshToken)),
                ),
            )
        return http.send(
            HttpRequest(
                method = "POST",
                url = joinUrl(url, "/auth/v1/token?grant_type=refresh_token"),
                headers = supabaseHeaders(key, key) + jsonContentHeader(),
                body = body,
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
    private val appVersion: String,
) {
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

    /**
     * Wraps one event for PostHog and writes the installed app version onto that event.
     */
    fun captureBody(eventJson: String): String =
        """{"api_key":${jsonString(key)},"batch":[${eventWithPhoneCapture(eventJson, appVersion)}]}"""

    /**
     * Builds the PostHog flags body a phone may send. geoip_disable keeps the request from storing
     * a place worked out from the address.
     */
    fun flagsBody(installation: String): String = postHogFlagsBody(key, installation)
}

internal const val APP_VERSION_PROPERTY = "\$app_version"

internal const val GEOIP_DISABLE_PROPERTY = "\$geoip_disable"

/**
 * Writes the installed app version and `$geoip_disable` onto a PostHog event. Leaves the event
 * unchanged when the text is not a JSON object. A blank version still gets `$geoip_disable`.
 */
internal fun eventWithPhoneCapture(
    eventJson: String,
    appVersion: String,
): String {
    val event = parseJson(eventJson)?.asObject()?.toMutableMap() ?: return eventJson
    val properties = event.objectField("properties")?.toMutableMap() ?: linkedMapOf()
    if (appVersion.isNotEmpty()) properties[APP_VERSION_PROPERTY] = jsonStringValue(appVersion)
    properties[GEOIP_DISABLE_PROPERTY] = jsonBoolValue(true)
    event["properties"] = jsonObject(properties)
    return encodeJson(jsonObject(event))
}

internal fun postHogFlagsBody(
    key: String,
    installation: String,
): String =
    encodeJson(
        jsonObject(
            mapOf(
                "token" to jsonStringValue(key),
                "distinct_id" to jsonStringValue(installation),
                "geoip_disable" to jsonBoolValue(true),
            ),
        ),
    )

class ApiClient(
    private val url: String,
    private val http: HttpCall,
) {
    /**
     * Reads the public catalogue. This call needs no session. An unpublished catalogue version still
     * yields names.
     *
     * @param query a plant name or id, or empty for the whole catalogue
     */
    fun readCatalogue(query: String = ""): CatalogueReading? {
        val path =
            if (query.isBlank()) {
                "/catalogue"
            } else {
                "/catalogue?q=${encodeQueryValue(query)}"
            }
        val answer =
            http.send(
                HttpRequest(
                    method = "GET",
                    url = joinUrl(url, path),
                    timeoutMs = SERVICE_TIMEOUT_MS,
                ),
            ) ?: return null
        if (answer.status != HTTP_OK) return null
        return catalogueFrom(answer.body)
    }

    /**
     * Reads the flags the product API evaluated for this person. Answers null without a session.
     *
     * @param accessToken the gardener's Supabase session, or null when nobody is signed in
     */
    fun readFlags(accessToken: String?): FlagReading? {
        val token = accessToken ?: return null
        val answer =
            http.send(
                HttpRequest(
                    method = "GET",
                    url = joinUrl(url, "/flags"),
                    headers = mapOf("Authorization" to "Bearer $token"),
                    timeoutMs = SERVICE_TIMEOUT_MS,
                ),
            ) ?: return null
        if (answer.status != HTTP_OK) return null
        return flagReadingFrom(answer.body)
    }

    /**
     * Reads the rebuild garden the product API holds for this person. Answers null without a
     * Supabase session. The phone does not parse this body into the old public garden_spaces rows.
     *
     * @param accessToken the gardener's Supabase session, or null when nobody is signed in
     */
    fun readGarden(accessToken: String?): HttpResponse? = signedGet("/garden", accessToken)

    /**
     * Deletes the signed-in person and their Supabase Auth user. Answers null without a session.
     *
     * @param accessToken the gardener's Supabase session, or null when nobody is signed in
     */
    fun deleteAccount(accessToken: String?): HttpResponse? {
        val token = accessToken ?: return null
        return http.send(
            HttpRequest(
                method = "DELETE",
                url = joinUrl(url, "/account"),
                headers = mapOf("Authorization" to "Bearer $token"),
                timeoutMs = SERVICE_TIMEOUT_MS,
            ),
        )
    }

    private fun signedGet(
        path: String,
        accessToken: String?,
    ): HttpResponse? {
        val token = accessToken ?: return null
        return http.send(
            HttpRequest(
                method = "GET",
                url = joinUrl(url, path),
                headers = mapOf("Authorization" to "Bearer $token"),
                timeoutMs = SERVICE_TIMEOUT_MS,
            ),
        )
    }
}

class LiveServices(
    val env: PartialPublicEnv,
    private val http: HttpCall,
    private val appVersion: String = "",
) {
    fun supabase(): SupabaseClient? {
        val url = env.supabaseUrl ?: return null
        return SupabaseClient(url, env.supabasePublishableKey, http)
    }

    fun engine(): EngineClient? {
        val url = env.engineUrl ?: return null
        return EngineClient(url, http)
    }

    /**
     * Opens garden reads and writes for a signed-in session. Garden reads wait for that session.
     */
    fun gardenAccount(session: GardenerSession?): GardenAccount? {
        val client = supabase() ?: return null
        return GardenAccount(client, session)
    }

    fun posthog(): PostHogClient? {
        val key = env.posthogKey ?: return null
        val host = env.posthogHost ?: return null
        return PostHogClient(key, host.trimEnd('/'), http, appVersion)
    }

    fun api(): ApiClient? {
        val url = env.apiUrl ?: return null
        return ApiClient(url, http)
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
            api = connectApi(),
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

    private fun connectApi(): ServiceStatus {
        val client = api()
        if (client == null) {
            return ServiceStatus(
                name = "API",
                state = ServiceState.Unconfigured,
                detail = "The product API is not configured on this build.",
            )
        }
        return ServiceStatus(
            name = "API",
            state = ServiceState.Uncalled,
            detail = "The product API is configured. Flags wait for a signed-in session.",
        )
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

internal fun supabaseHeaders(
    publishableKey: String,
    bearer: String,
): Map<String, String> =
    mapOf(
        "apikey" to publishableKey,
        "Authorization" to "Bearer $bearer",
    )

internal fun jsonContentHeader(): Map<String, String> = mapOf("Content-Type" to "application/json")

internal fun providerName(provider: SignInProvider): String =
    when (provider) {
        SignInProvider.Apple -> "apple"
        SignInProvider.Google -> "google"
        SignInProvider.Email -> "email"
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
