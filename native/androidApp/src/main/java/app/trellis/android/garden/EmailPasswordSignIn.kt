package app.trellis.android.garden

import app.trellis.GardenerSession
import app.trellis.HttpCall
import app.trellis.HttpRequest
import app.trellis.HttpResponse
import app.trellis.PartialPublicEnv
import app.trellis.SERVICE_TIMEOUT_MS
import app.trellis.SignInProvider
import app.trellis.encodeJson
import app.trellis.gardenerSessionFrom
import app.trellis.jsonObject
import app.trellis.jsonStringValue
import app.trellis.isLocalSession as sharedLocalSession

private const val LOCAL_SESSION_MS = 86_400_000L
private const val HTTP_SUCCESS_MIN = 200
private const val HTTP_SUCCESS_LIMIT = 300
private const val EMAIL_PASSWORD_PATH = "/auth/v1/token?grant_type=password"
private const val EMAIL_SIGNUP_PATH = "/auth/v1/signup"

enum class EmailAccountAction {
    SignIn,
    CreateAccount,
}

data class EmailAccountAttempt(
    val email: String,
    val password: String,
    val nowEpochMs: Long,
    val action: EmailAccountAction,
)

class EmailPasswordSignIn(
    private val env: PartialPublicEnv,
    private val http: HttpCall,
) : SignIn {
    override fun finish(attempt: EmailAccountAttempt): Pair<SignInOutcome, GardenerSession?> {
        val address = attempt.email.trim()
        if (address.isEmpty() || attempt.password.isEmpty()) {
            return SignInOutcome.Failed to null
        }
        val supabaseUrl = env.supabaseUrl
        val publishableKey = env.supabasePublishableKey
        if (supabaseUrl == null || publishableKey == null) {
            return SignInOutcome.SignedIn to localSession(attempt.nowEpochMs)
        }
        val session =
            exchangeEmail(
                EmailExchange(
                    action = attempt.action,
                    email = address,
                    password = attempt.password,
                    nowEpochMs = attempt.nowEpochMs,
                    supabaseUrl = supabaseUrl,
                    publishableKey = publishableKey,
                ),
            ) ?: return SignInOutcome.Failed to null
        return SignInOutcome.SignedIn to session
    }

    private fun exchangeEmail(exchange: EmailExchange): GardenerSession? {
        val response = sendPasswordGrant(exchange) ?: return null
        if (!httpSucceeded(response)) return null
        return gardenerSessionFrom(
            body = response.body,
            nowEpochMs = exchange.nowEpochMs,
            provider = SignInProvider.Email,
        )
    }

    private fun sendPasswordGrant(exchange: EmailExchange): HttpResponse? {
        val path =
            if (exchange.action == EmailAccountAction.CreateAccount) {
                EMAIL_SIGNUP_PATH
            } else {
                EMAIL_PASSWORD_PATH
            }
        return http.send(
            HttpRequest(
                method = "POST",
                url = joinHost(exchange.supabaseUrl, path),
                headers =
                    mapOf(
                        "apikey" to exchange.publishableKey,
                        "Authorization" to "Bearer ${exchange.publishableKey}",
                        "Content-Type" to "application/json",
                    ),
                body = passwordBody(exchange.email, exchange.password),
                timeoutMs = SERVICE_TIMEOUT_MS,
            ),
        )
    }
}

private data class EmailExchange(
    val action: EmailAccountAction,
    val email: String,
    val password: String,
    val nowEpochMs: Long,
    val supabaseUrl: String,
    val publishableKey: String,
)

fun isLocalSession(session: GardenerSession?): Boolean = sharedLocalSession(session)

private fun localSession(nowEpochMs: Long): GardenerSession =
    GardenerSession(
        userId = "local-phone",
        accessToken = "local",
        refreshToken = "local",
        expiresAtEpochMs = nowEpochMs + LOCAL_SESSION_MS,
        provider = SignInProvider.Email,
    )

private fun httpSucceeded(response: HttpResponse): Boolean = response.status >= HTTP_SUCCESS_MIN && response.status < HTTP_SUCCESS_LIMIT

private fun passwordBody(
    email: String,
    password: String,
): String =
    encodeJson(
        jsonObject(
            mapOf(
                "email" to jsonStringValue(email),
                "password" to jsonStringValue(password),
            ),
        ),
    )

private fun joinHost(
    base: String,
    path: String,
): String {
    val trimmed = base.trimEnd('/')
    return trimmed + path
}
