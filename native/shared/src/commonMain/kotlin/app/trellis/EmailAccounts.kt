package app.trellis

const val EMAIL_RESEND_WAIT_MS = 60_000L

private const val PASSWORD_GRANT_PATH = "/auth/v1/token?grant_type=password"
private const val PKCE_GRANT_PATH = "/auth/v1/token?grant_type=pkce"
private const val SIGNUP_PATH = "/auth/v1/signup"
private const val RECOVER_PATH = "/auth/v1/recover"
private const val USER_PATH = "/auth/v1/user"
private const val CHALLENGE_METHOD = "s256"
private const val EXPIRED_LINK_MARK = "error_code=otp_expired"
private val SUCCESS_STATUSES = 200..299
private val SERVER_FAULT_STATUSES = 500..599
private val SESSION_REFUSED_STATUSES = setOf(401, 403)

private val ADDRESS_IN_USE_CODES = setOf("user_already_exists", "email_exists")
private val MAIL_REFUSED_CODES = setOf("over_email_send_rate_limit", "email_address_not_authorized")

private val REFUSED_FOR_ANY_ADDRESS =
    mapOf(
        "validation_failed" to EmailOutcome.AddressRefused,
        "weak_password" to EmailOutcome.PasswordTooWeak,
        "signup_disabled" to EmailOutcome.Failed,
        "email_provider_disabled" to EmailOutcome.Failed,
        "captcha_failed" to EmailOutcome.Failed,
        "over_request_rate_limit" to EmailOutcome.Failed,
    )

enum class EmailPurpose {
    ConfirmAddress,
    ResetPassword,
}

data class PkcePair(
    val verifier: String,
    val challenge: String,
)

fun interface PkceMaker {
    /**
     * Makes a random verifier and its S256 challenge, which needs the platform's own cryptography.
     */
    fun next(): PkcePair
}

interface EmailProofStore {
    /**
     * Reads the proof for the last email of this purpose, or null when none is waiting.
     */
    fun read(purpose: EmailPurpose): PkcePair?

    fun write(
        purpose: EmailPurpose,
        proof: PkcePair,
    )

    fun clear(purpose: EmailPurpose)
}

enum class EmailOutcome {
    SignedIn,
    ConfirmationSent,
    ResetSent,
    ChooseNewPassword,
    AskedTooSoon,
    EmailNotSent,
    LoginMismatch,
    AddressMissing,
    AddressRefused,
    AddressInUse,
    PasswordMissing,
    PasswordTooWeak,
    PasswordUnchanged,
    LinkSpent,
    NotAnEmailLink,
    Unreachable,
    Failed,
}

data class EmailAnswer(
    val outcome: EmailOutcome,
    val session: GardenerSession?,
)

data class EmailLogin(
    val email: String,
    val password: String,
)

private data class SentEmail(
    val address: String,
    val purpose: EmailPurpose,
    val sentAtEpochMs: Long,
)

class EmailAccounts(
    private val env: PartialPublicEnv,
    private val http: HttpCall,
    private val proofs: EmailProofStore,
    private val pkce: PkceMaker,
) {
    private val sent = mutableListOf<SentEmail>()

    fun signIn(
        login: EmailLogin,
        nowEpochMs: Long,
    ): EmailAnswer {
        missingFrom(login)?.let { return answer(it) }
        val response =
            post(PASSWORD_GRANT_PATH, loginFields(login)) ?: return answer(EmailOutcome.Unreachable)
        sessionFrom(response, nowEpochMs)?.let { return EmailAnswer(EmailOutcome.SignedIn, it) }
        return answer(signInRefusal(response))
    }

    /**
     * Creates an account, or sends its confirmation again.
     */
    fun createAccount(
        login: EmailLogin,
        nowEpochMs: Long,
    ): EmailAnswer {
        missingFrom(login)?.let { return answer(it) }
        val email = SentEmail(login.email.trim(), EmailPurpose.ConfirmAddress, nowEpochMs)
        if (askedTooSoon(email)) return answer(EmailOutcome.AskedTooSoon)
        val response =
            post(withRedirect(SIGNUP_PATH), loginFields(login) + proofFields(email.purpose))
                ?: return answer(EmailOutcome.Unreachable)
        sessionFrom(response, nowEpochMs)?.let { return EmailAnswer(EmailOutcome.SignedIn, it) }
        signUpRefusal(response)?.let { return answer(it) }
        remember(email)
        return answer(EmailOutcome.ConfirmationSent)
    }

    /**
     * Asks for a reset email. The answer is the same when nobody has an account at this address.
     */
    fun askForReset(
        address: String,
        nowEpochMs: Long,
    ): EmailAnswer {
        val email = SentEmail(address.trim(), EmailPurpose.ResetPassword, nowEpochMs)
        if (email.address.isEmpty()) return answer(EmailOutcome.AddressMissing)
        if (askedTooSoon(email)) return answer(EmailOutcome.AskedTooSoon)
        val fields = mapOf("email" to email.address) + proofFields(email.purpose)
        val response =
            post(withRedirect(RECOVER_PATH), fields) ?: return answer(EmailOutcome.Unreachable)
        refusalForAnyAddress(response)?.let { return answer(it) }
        remember(email)
        return answer(EmailOutcome.ResetSent)
    }

    /**
     * Opens a link from either email. It opens only on the phone that asked, because that phone
     * alone holds the verifier. A reset answers with a session that must not be kept until
     * [saveNewPassword] accepts a password. A callback that belongs to Google sign-in answers
     * NotAnEmailLink, and its code can still be spent.
     */
    fun openLink(
        callback: String,
        nowEpochMs: Long,
    ): EmailAnswer {
        if (!callback.startsWith(GARDEN_OAUTH_REDIRECT)) return answer(EmailOutcome.NotAnEmailLink)
        if (callback.contains(EXPIRED_LINK_MARK)) return answer(EmailOutcome.LinkSpent)
        val code = oauthCodeFrom(callback) ?: return answer(EmailOutcome.NotAnEmailLink)
        for (purpose in EmailPurpose.entries) {
            val proof = proofs.read(purpose) ?: continue
            val response = redeem(code, proof) ?: return answer(EmailOutcome.Unreachable)
            val session = sessionFrom(response, nowEpochMs) ?: continue
            proofs.clear(purpose)
            return EmailAnswer(openedOutcome(purpose), session)
        }
        return answer(EmailOutcome.NotAnEmailLink)
    }

    fun saveNewPassword(
        session: GardenerSession,
        password: String,
    ): EmailAnswer {
        if (password.isEmpty()) return answer(EmailOutcome.PasswordMissing)
        val response =
            send("PUT", USER_PATH, mapOf("password" to password), session.accessToken)
                ?: return answer(EmailOutcome.Unreachable)
        if (response.status in SUCCESS_STATUSES) return EmailAnswer(EmailOutcome.SignedIn, session)
        if (response.status in SESSION_REFUSED_STATUSES) return answer(EmailOutcome.LinkSpent)
        return answer(passwordRefusal(response))
    }

    /**
     * Repeats the server's own wait between two emails to one address. The server refuses the
     * second only when the address has an account, so the phone has to refuse it for every address.
     */
    private fun askedTooSoon(email: SentEmail): Boolean =
        sent.any {
            it.address == email.address &&
                it.purpose == email.purpose &&
                email.sentAtEpochMs - it.sentAtEpochMs < EMAIL_RESEND_WAIT_MS
        }

    private fun remember(email: SentEmail) {
        sent.removeAll { it.address == email.address && it.purpose == email.purpose }
        sent += email
    }

    /**
     * Gives the challenge for the next email of this purpose. A waiting proof is used again, so an
     * earlier email still opens when the server declines to send another.
     */
    private fun proofFields(purpose: EmailPurpose): Map<String, String> {
        val proof = proofs.read(purpose) ?: pkce.next().also { proofs.write(purpose, it) }
        return mapOf("code_challenge" to proof.challenge, "code_challenge_method" to CHALLENGE_METHOD)
    }

    private fun redeem(
        code: String,
        proof: PkcePair,
    ): HttpResponse? = post(PKCE_GRANT_PATH, mapOf("auth_code" to code, "code_verifier" to proof.verifier))

    private fun post(
        path: String,
        fields: Map<String, String>,
    ): HttpResponse? = send("POST", path, fields, bearer = null)

    /**
     * Sends one auth request. Answers null when this build has no Supabase values or no server
     * replied.
     *
     * @param bearer - the gardener's access token, or null to send the publishable key
     */
    private fun send(
        method: String,
        path: String,
        fields: Map<String, String>,
        bearer: String?,
    ): HttpResponse? {
        val url = env.supabaseUrl ?: return null
        val key = env.supabasePublishableKey ?: return null
        return http.send(
            HttpRequest(
                method = method,
                url = joinUrl(url, path),
                headers = supabaseHeaders(key, bearer ?: key) + jsonContentHeader(),
                body = encodeJson(jsonObject(fields.mapValues { jsonStringValue(it.value) })),
                timeoutMs = SERVICE_TIMEOUT_MS,
            ),
        )
    }
}

private fun answer(outcome: EmailOutcome): EmailAnswer = EmailAnswer(outcome, session = null)

private fun missingFrom(login: EmailLogin): EmailOutcome? {
    if (login.email.isBlank()) return EmailOutcome.AddressMissing
    if (login.password.isEmpty()) return EmailOutcome.PasswordMissing
    return null
}

private fun loginFields(login: EmailLogin): Map<String, String> = mapOf("email" to login.email.trim(), "password" to login.password)

private fun withRedirect(path: String): String = "$path?redirect_to=${urlEncode(GARDEN_OAUTH_REDIRECT)}"

private fun openedOutcome(purpose: EmailPurpose): EmailOutcome =
    when (purpose) {
        EmailPurpose.ConfirmAddress -> EmailOutcome.SignedIn
        EmailPurpose.ResetPassword -> EmailOutcome.ChooseNewPassword
    }

private fun signInRefusal(response: HttpResponse): EmailOutcome =
    when (errorCodeOf(response)) {
        "email_not_confirmed" -> EmailOutcome.ConfirmationSent
        "invalid_credentials" -> EmailOutcome.LoginMismatch
        else -> EmailOutcome.Failed
    }

/**
 * Names why no confirmation went out, or null when one did.
 */
private fun signUpRefusal(response: HttpResponse): EmailOutcome? {
    if (isAddressInUse(response)) return EmailOutcome.AddressInUse
    if (response.status in SUCCESS_STATUSES) return null
    if (response.status in SERVER_FAULT_STATUSES) return EmailOutcome.EmailNotSent
    val code = errorCodeOf(response)
    if (code in MAIL_REFUSED_CODES) return EmailOutcome.EmailNotSent
    return REFUSED_FOR_ANY_ADDRESS[code] ?: EmailOutcome.Failed
}

/**
 * Tells whether a sign-up met a confirmed account. With confirmation emails on, the server answers
 * 200 with a stand-in user who has no identities, and sends nothing.
 */
private fun isAddressInUse(response: HttpResponse): Boolean {
    if (errorCodeOf(response) in ADDRESS_IN_USE_CODES) return true
    val user = parseJson(response.body)?.asObject()
    return response.status in SUCCESS_STATUSES && user?.arrayField("identities")?.isEmpty() == true
}

private fun sessionFrom(
    response: HttpResponse,
    nowEpochMs: Long,
): GardenerSession? {
    if (response.status !in SUCCESS_STATUSES) return null
    return gardenerSessionFrom(response.body, nowEpochMs, SignInProvider.Email)
}

/**
 * Names a refusal the server settles before it looks the address up, or null when the reply could
 * depend on whether this address has an account. A server fault is in the second group, because only an address
 * that gets an email can meet a mail fault.
 */
private fun refusalForAnyAddress(response: HttpResponse): EmailOutcome? {
    if (response.status in SUCCESS_STATUSES || response.status in SERVER_FAULT_STATUSES) return null
    val code = errorCodeOf(response) ?: return EmailOutcome.Failed
    return REFUSED_FOR_ANY_ADDRESS[code]
}

private fun passwordRefusal(response: HttpResponse): EmailOutcome =
    when (errorCodeOf(response)) {
        "weak_password" -> EmailOutcome.PasswordTooWeak
        "same_password" -> EmailOutcome.PasswordUnchanged
        else -> EmailOutcome.Failed
    }

private fun errorCodeOf(response: HttpResponse): String? = parseJson(response.body)?.asObject()?.stringField("error_code")
