package app.trellis

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue

private const val NOW = 1_000_000L
private const val LATER = NOW + EMAIL_RESEND_WAIT_MS
private const val CALLBACK = "com.yudaelabs.trellis://auth/callback"
private const val SESSION_BODY =
    """{"access_token":"access","refresh_token":"refresh","expires_in":3600,"user":{"id":"user-1"}}"""
private val LOGIN = EmailLogin(" fern@example.com ", "garden-1234")

class EmailAccountsTest {
    @Test
    fun aResetAskLooksTheSameWhetherOrNotTheAddressHasAnAccount() {
        val replies =
            listOf(
                HttpResponse(200, "{}"),
                refusal(429, "over_email_send_rate_limit"),
                refusal(500, "unexpected_failure"),
                HttpResponse(504, "gateway timeout"),
            )
        for (reply in replies) {
            assertEquals(EmailOutcome.ResetSent, phone(reply).accounts.askForReset("fern@example.com", NOW).outcome)
        }
    }

    @Test
    fun aSignUpSaysWhatHappenedToTheConfirmation() {
        val replies =
            mapOf(
                HttpResponse(200, """{"id":"user-1","identities":[{"id":"1"}]}""") to EmailOutcome.ConfirmationSent,
                HttpResponse(200, """{"id":"stand-in","identities":[]}""") to EmailOutcome.AddressInUse,
                refusal(422, "user_already_exists") to EmailOutcome.AddressInUse,
                refusal(429, "over_email_send_rate_limit") to EmailOutcome.EmailNotSent,
                refusal(400, "email_address_not_authorized") to EmailOutcome.EmailNotSent,
                refusal(500, "unexpected_failure") to EmailOutcome.EmailNotSent,
            )
        for ((reply, outcome) in replies) {
            assertEquals(outcome, phone(reply).accounts.createAccount(LOGIN, NOW).outcome, reply.body)
        }
    }

    @Test
    fun aFailedSignInNamesItsOwnReason() {
        val replies =
            mapOf(
                refusal(400, "invalid_credentials") to CoverNotice.LoginMismatch,
                refusal(500, "unexpected_failure") to CoverNotice.SignInFailed,
                null to CoverNotice.Unreachable,
            )
        for ((reply, notice) in replies) {
            val outcome = phone(reply).accounts.signIn(LOGIN, NOW).outcome
            assertEquals(notice, coverAfter(CoverStep.SignIn, outcome).notice)
        }
    }

    @Test
    fun aRefusalThatFitsAnyAddressIsShown() {
        assertEquals(
            EmailOutcome.PasswordTooWeak,
            phone(refusal(422, "weak_password")).accounts.createAccount(LOGIN, NOW).outcome,
        )
        assertEquals(
            EmailOutcome.AddressRefused,
            phone(refusal(400, "validation_failed")).accounts.askForReset("fern", NOW).outcome,
        )
        assertEquals(EmailOutcome.Unreachable, phone(null).accounts.askForReset("fern@example.com", NOW).outcome)
    }

    @Test
    fun askingTwiceInAMinuteSendsOneRequestForAnyAddress() {
        val phone = phone(HttpResponse(200, "{}"))
        phone.accounts.askForReset("fern@example.com", NOW)
        assertEquals(EmailOutcome.AskedTooSoon, phone.accounts.askForReset("fern@example.com", LATER - 1).outcome)
        assertEquals(1, phone.http.requests.size)
        assertEquals(EmailOutcome.ResetSent, phone.accounts.askForReset("fern@example.com", LATER).outcome)
    }

    @Test
    fun anUnconfirmedAddressIsSentToTheCheckEmailPage() {
        val phone = phone(refusal(400, "email_not_confirmed"))
        assertEquals(EmailOutcome.ConfirmationSent, phone.accounts.signIn(LOGIN, NOW).outcome)
    }

    @Test
    fun aSecondEmailKeepsTheFirstOneOpenable() {
        val phone = phone(HttpResponse(200, "{}"))
        phone.accounts.askForReset("fern@example.com", NOW)
        phone.accounts.askForReset("fern@example.com", LATER)
        val challenges = phone.http.requests.map { parseJson(it.body!!)!!.asObject()!!.stringField("code_challenge") }
        assertEquals(listOf<String?>("challenge-1", "challenge-1"), challenges)
        assertTrue(phone.http.requests.all { it.url.endsWith("?redirect_to=com.yudaelabs.trellis%3A%2F%2Fauth%2Fcallback") })
    }

    @Test
    fun aConfirmationLinkSignsInWhileAResetIsAlsoWaiting() {
        val phone = phone(HttpResponse(200, "{}"))
        phone.accounts.createAccount(LOGIN, NOW)
        phone.accounts.askForReset("fern@example.com", NOW)
        phone.http.redeems("verifier-1")
        val opened = phone.accounts.openLink("$CALLBACK?code=abc", NOW)
        assertEquals(EmailOutcome.SignedIn, opened.outcome)
        assertEquals("user-1", opened.session?.userId)
        assertNull(phone.proofs.read(EmailPurpose.ConfirmAddress))
        assertNotNull(phone.proofs.read(EmailPurpose.ResetPassword))
    }

    @Test
    fun aResetLinkAsksForANewPasswordBeforeAnythingElse() {
        val phone = phone(HttpResponse(200, "{}"))
        phone.accounts.askForReset("fern@example.com", NOW)
        phone.http.redeems("verifier-1")
        val opened = phone.accounts.openLink("$CALLBACK?code=abc", NOW)
        assertEquals(EmailOutcome.ChooseNewPassword, opened.outcome)
        phone.http.replyWith(HttpResponse(200, "{}"))
        assertEquals(EmailOutcome.SignedIn, phone.accounts.saveNewPassword(opened.session!!, "garden-5678").outcome)
        val saved = phone.http.requests.last()
        assertEquals("PUT", saved.method)
        assertEquals("Bearer access", saved.headers["Authorization"])
    }

    @Test
    fun aLinkThisPhoneDidNotAskForIsLeftForGoogle() {
        val phone = phone(HttpResponse(200, SESSION_BODY))
        assertEquals(EmailOutcome.NotAnEmailLink, phone.accounts.openLink("$CALLBACK?code=abc", NOW).outcome)
        assertTrue(phone.http.requests.isEmpty())
        val tokens = "$CALLBACK#access_token=stolen&refresh_token=stolen&type=recovery"
        assertEquals(EmailOutcome.NotAnEmailLink, phone.accounts.openLink(tokens, NOW).outcome)
        val spent = "$CALLBACK?error=access_denied&error_code=otp_expired"
        assertEquals(EmailOutcome.LinkSpent, phone.accounts.openLink(spent, NOW).outcome)
    }

    @Test
    fun aRefusedPasswordKeepsTheGardenerOnTheirPage() {
        val session = gardenerSessionFrom(SESSION_BODY, NOW, SignInProvider.Email)!!
        val outcomes =
            listOf(refusal(422, "weak_password"), refusal(422, "same_password"), refusal(403, "session_not_found"))
                .map { phone(it).accounts.saveNewPassword(session, "abc").outcome }
        assertEquals(
            listOf(EmailOutcome.PasswordTooWeak, EmailOutcome.PasswordUnchanged, EmailOutcome.LinkSpent),
            outcomes,
        )
        assertEquals(CoverStep.ChoosePassword, coverAfter(CoverStep.ChoosePassword, outcomes.first()).step)
    }

    @Test
    fun sendingAgainStaysOnTheCheckEmailPageAndSaysSo() {
        val first = coverAfter(CoverStep.ForgotPassword, EmailOutcome.ResetSent)
        assertEquals(CoverState(CoverStep.ResetSent, null), first)
        assertEquals(CoverNotice.SentAgain, coverAfter(first.step, EmailOutcome.ResetSent).notice)
        assertEquals(
            CoverState(CoverStep.ResetSent, CoverNotice.WaitToSend),
            coverAfter(CoverStep.ForgotPassword, EmailOutcome.AskedTooSoon),
        )
        assertEquals(
            CoverState(CoverStep.ConfirmationSent, CoverNotice.WaitToSend),
            coverAfter(CoverStep.CreateAccount, EmailOutcome.AskedTooSoon),
        )
    }
}

private class EmailPhone(
    val http: AuthServer,
) {
    val proofs = MemoryProofs()
    private var made = 0
    val accounts =
        EmailAccounts(
            env =
                PartialPublicEnv(
                    supabaseUrl = "https://aaaaaaaaaaaaaaaaaaaa.supabase.co",
                    supabasePublishableKey = "sb_publishable_0000000000000000000000",
                ),
            http = http,
            proofs = proofs,
            pkce = {
                made += 1
                PkcePair("verifier-$made", "challenge-$made")
            },
        )
}

private class AuthServer(
    private var reply: HttpResponse?,
) : HttpCall {
    val requests = mutableListOf<HttpRequest>()
    private var openVerifier: String? = null

    fun replyWith(next: HttpResponse) {
        reply = next
        openVerifier = null
    }

    fun redeems(verifier: String) {
        openVerifier = verifier
    }

    override fun send(request: HttpRequest): HttpResponse? {
        requests += request
        val expected = openVerifier ?: return reply
        if (request.body.orEmpty().contains("\"$expected\"")) return HttpResponse(200, SESSION_BODY)
        return refusal(400, "bad_code_verifier")
    }
}

private class MemoryProofs : EmailProofStore {
    private val held = mutableMapOf<EmailPurpose, PkcePair>()

    override fun read(purpose: EmailPurpose): PkcePair? = held[purpose]

    override fun write(
        purpose: EmailPurpose,
        proof: PkcePair,
    ) {
        held[purpose] = proof
    }

    override fun clear(purpose: EmailPurpose) {
        held.remove(purpose)
    }
}

private fun phone(reply: HttpResponse?): EmailPhone = EmailPhone(AuthServer(reply))

private fun refusal(
    status: Int,
    code: String,
): HttpResponse = HttpResponse(status, """{"code":$status,"error_code":"$code","msg":"no"}""")
