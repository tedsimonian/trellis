package app.trellis.android.garden

import android.util.Base64
import app.trellis.GARDEN_OAUTH_REDIRECT
import app.trellis.GardenerSession
import app.trellis.HttpCall
import app.trellis.HttpRequest
import app.trellis.PartialPublicEnv
import app.trellis.SERVICE_TIMEOUT_MS
import app.trellis.SignInProvider
import app.trellis.encodeJson
import app.trellis.gardenerSessionFrom
import app.trellis.googleAuthorizeUrl
import app.trellis.jsonObject
import app.trellis.jsonStringValue
import app.trellis.oauthCodeFrom
import java.security.MessageDigest
import java.security.SecureRandom

private const val VERIFIER_BYTES = 32
private const val HTTP_SUCCESS_MIN = 200
private const val HTTP_SUCCESS_LIMIT = 300
private const val PKCE_PATH = "/auth/v1/token?grant_type=pkce"

class GooglePkce(
    private val env: PartialPublicEnv,
    private val http: HttpCall,
) {
    var verifier: String? = null
        private set

    var pageOpen = false
        private set

    /**
     * Starts Google sign-in. Answers the authorize address, or null when this build has no
     * Supabase keys.
     */
    fun start(): String? {
        val supabaseUrl = env.supabaseUrl ?: return null
        if (env.supabasePublishableKey == null) return null
        val next = newVerifier()
        verifier = next
        pageOpen = true
        return googleAuthorizeUrl(supabaseUrl, challengeOf(next))
    }

    /**
     * Lets the next tap start a sign-in again. The browser never says that a gardener left Google's
     * page without finishing, so the phone calls this when they are back on the cover.
     */
    fun leavePage() {
        pageOpen = false
    }

    fun finish(
        callback: String,
        nowEpochMs: Long,
    ): Pair<SignInOutcome, GardenerSession?> {
        val code = oauthCodeFrom(callback) ?: return SignInOutcome.Failed to null
        val held = verifier ?: return SignInOutcome.Failed to null
        verifier = null
        val session = exchange(code, held, nowEpochMs) ?: return SignInOutcome.Failed to null
        return SignInOutcome.SignedIn to session
    }

    fun isCallback(address: String): Boolean = address.startsWith(GARDEN_OAUTH_REDIRECT)

    private fun exchange(
        code: String,
        codeVerifier: String,
        nowEpochMs: Long,
    ): GardenerSession? {
        val supabaseUrl = env.supabaseUrl ?: return null
        val publishableKey = env.supabasePublishableKey ?: return null
        val response =
            http.send(
                HttpRequest(
                    method = "POST",
                    url = supabaseUrl.trimEnd('/') + PKCE_PATH,
                    headers =
                        mapOf(
                            "apikey" to publishableKey,
                            "Authorization" to "Bearer $publishableKey",
                            "Content-Type" to "application/json",
                        ),
                    body = pkceBody(code, codeVerifier),
                    timeoutMs = SERVICE_TIMEOUT_MS,
                ),
            ) ?: return null
        if (response.status < HTTP_SUCCESS_MIN || response.status >= HTTP_SUCCESS_LIMIT) return null
        return gardenerSessionFrom(response.body, nowEpochMs, SignInProvider.Google)
    }
}

private fun newVerifier(): String {
    val bytes = ByteArray(VERIFIER_BYTES)
    SecureRandom().nextBytes(bytes)
    return Base64.encodeToString(bytes, Base64.URL_SAFE or Base64.NO_WRAP or Base64.NO_PADDING)
}

private fun challengeOf(verifier: String): String {
    val digest = MessageDigest.getInstance("SHA-256").digest(verifier.toByteArray())
    return Base64.encodeToString(digest, Base64.URL_SAFE or Base64.NO_WRAP or Base64.NO_PADDING)
}

private fun pkceBody(
    code: String,
    verifier: String,
): String =
    encodeJson(
        jsonObject(
            mapOf(
                "auth_code" to jsonStringValue(code),
                "code_verifier" to jsonStringValue(verifier),
            ),
        ),
    )
