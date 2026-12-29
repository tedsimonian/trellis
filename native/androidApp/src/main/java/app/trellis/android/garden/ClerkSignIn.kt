package app.trellis.android.garden

import app.trellis.GardenerSession
import app.trellis.LOCAL_ACCESS_TOKEN
import app.trellis.SignInProvider
import app.trellis.clerkGardenerSession
import com.clerk.api.Clerk
import com.clerk.api.auth.types.MfaType
import com.clerk.api.auth.types.VerificationType
import com.clerk.api.network.serialization.ClerkResult
import com.clerk.api.signin.SignIn
import com.clerk.api.signin.sendMfaEmailCode
import com.clerk.api.signin.verifyMfaCode
import com.clerk.api.signup.SignUp
import com.clerk.api.signup.sendEmailCode
import com.clerk.api.signup.verifyCode
import com.clerk.api.sso.OAuthProvider
import com.clerk.api.sso.OAuthResult

private const val EMAIL_CODE_STRATEGY = "email_code"

enum class SignInOutcome {
    SignedIn,
    Failed,
    NeedsVerification,
    NeedsDeviceTrust,
}

data class CoverAttempt(
    val email: String,
    val password: String,
    val code: String,
    val nowEpochMs: Long,
)

class ClerkSignIn {
    suspend fun signInWithGoogle(nowEpochMs: Long): Pair<SignInOutcome, GardenerSession?> {
        if (!clerkSessionReady()) return SignInOutcome.Failed to null
        if (!Clerk.isGoogleOneTapEnabled) return oauthFallback(nowEpochMs)
        return when (val result = Clerk.auth.signInWithGoogleOneTap()) {
            is ClerkResult.Success -> sessionFromGoogle(result.value.outcome, nowEpochMs)
            is ClerkResult.Failure -> oauthFallback(nowEpochMs)
        }
    }

    suspend fun signInWithPassword(attempt: CoverAttempt): Pair<SignInOutcome, GardenerSession?> {
        val address = attempt.email.trim()
        if (!clerkSessionReady() || address.isEmpty() || attempt.password.isEmpty()) {
            return SignInOutcome.Failed to null
        }
        return when (
            val result =
                Clerk.auth.signInWithPassword {
                    identifier = address
                    password = attempt.password
                }
        ) {
            is ClerkResult.Success -> afterPasswordSignIn(result.value, attempt)
            is ClerkResult.Failure -> SignInOutcome.Failed to null
        }
    }

    suspend fun createAccount(attempt: CoverAttempt): Pair<SignInOutcome, GardenerSession?> {
        val address = attempt.email.trim()
        if (!clerkSessionReady() || address.isEmpty() || attempt.password.isEmpty()) {
            return SignInOutcome.Failed to null
        }
        return when (
            val result =
                Clerk.auth.signUp {
                    email = address
                    password = attempt.password
                }
        ) {
            is ClerkResult.Success -> afterSignUp(result.value, attempt)
            is ClerkResult.Failure -> SignInOutcome.Failed to null
        }
    }

    suspend fun verifyCode(attempt: CoverAttempt): Pair<SignInOutcome, GardenerSession?> {
        if (!clerkSessionReady() || attempt.code.isBlank()) return SignInOutcome.Failed to null
        Clerk.auth.currentSignUp?.let { signUp ->
            val verified = verifySignUp(signUp, attempt.code) ?: return SignInOutcome.Failed to null
            return afterSignUp(verified, attempt)
        }
        val signIn = Clerk.auth.currentSignIn ?: return SignInOutcome.Failed to null
        val verified = verifySignIn(signIn, attempt.code) ?: return SignInOutcome.Failed to null
        return afterPasswordSignIn(verified, attempt)
    }

    suspend fun restoreSession(
        nowEpochMs: Long,
        provider: SignInProvider,
    ): GardenerSession? {
        if (!clerkSessionReady() || Clerk.userFlow.value == null) return null
        return gardenerSessionFromClerk(provider, nowEpochMs)
    }

    suspend fun signOut() {
        if (!Clerk.isInitialized.value) return
        Clerk.auth.signOut()
    }
}

private fun clerkSessionReady(): Boolean = Clerk.isInitialized.value && Clerk.initializationError.value == null

private suspend fun oauthFallback(nowEpochMs: Long): Pair<SignInOutcome, GardenerSession?> =
    when (val result = Clerk.auth.signInWithOAuth(OAuthProvider.GOOGLE)) {
        is ClerkResult.Success -> sessionFromGoogle(result.value.outcome, nowEpochMs)
        is ClerkResult.Failure -> SignInOutcome.Failed to null
    }

private suspend fun sessionFromGoogle(
    outcome: OAuthResult.Outcome,
    nowEpochMs: Long,
): Pair<SignInOutcome, GardenerSession?> {
    val complete =
        when (outcome) {
            is OAuthResult.Outcome.SignIn -> outcome.signIn.status == SignIn.Status.COMPLETE
            is OAuthResult.Outcome.SignUp -> outcome.signUp.status == SignUp.Status.COMPLETE
            else -> false
        }
    if (!complete) return SignInOutcome.Failed to null
    val session = gardenerSessionFromClerk(SignInProvider.Google, nowEpochMs)
    return if (session == null) SignInOutcome.Failed to null else SignInOutcome.SignedIn to session
}

private suspend fun afterPasswordSignIn(
    signIn: SignIn,
    attempt: CoverAttempt,
): Pair<SignInOutcome, GardenerSession?> =
    when (signIn.status) {
        SignIn.Status.COMPLETE -> signedIn(SignInProvider.Email, attempt.nowEpochMs)
        SignIn.Status.NEEDS_CLIENT_TRUST, SignIn.Status.NEEDS_SECOND_FACTOR -> sendDeviceTrust(signIn)
        else -> SignInOutcome.Failed to null
    }

private suspend fun sendDeviceTrust(signIn: SignIn): Pair<SignInOutcome, GardenerSession?> {
    val emailFactor =
        signIn.supportedSecondFactors.orEmpty().firstOrNull { it.strategy == EMAIL_CODE_STRATEGY }
    val sent =
        if (emailFactor?.emailAddressId != null) {
            signIn.sendMfaEmailCode(emailAddressId = emailFactor.emailAddressId)
        } else {
            signIn.sendMfaEmailCode()
        }
    return when (sent) {
        is ClerkResult.Success -> SignInOutcome.NeedsDeviceTrust to null
        is ClerkResult.Failure -> SignInOutcome.Failed to null
    }
}

private suspend fun afterSignUp(
    signUp: SignUp,
    attempt: CoverAttempt,
): Pair<SignInOutcome, GardenerSession?> =
    when (signUp.status) {
        SignUp.Status.COMPLETE -> signedIn(SignInProvider.Email, attempt.nowEpochMs)
        SignUp.Status.MISSING_REQUIREMENTS -> prepareEmailCode(signUp)
        else -> SignInOutcome.Failed to null
    }

private suspend fun prepareEmailCode(signUp: SignUp): Pair<SignInOutcome, GardenerSession?> =
    when (signUp.sendEmailCode()) {
        is ClerkResult.Success -> SignInOutcome.NeedsVerification to null
        is ClerkResult.Failure -> SignInOutcome.Failed to null
    }

private suspend fun verifySignUp(
    signUp: SignUp,
    code: String,
): SignUp? =
    when (val result = signUp.verifyCode(code, VerificationType.EMAIL)) {
        is ClerkResult.Success -> result.value
        is ClerkResult.Failure -> null
    }

private suspend fun verifySignIn(
    signIn: SignIn,
    code: String,
): SignIn? =
    when (val result = signIn.verifyMfaCode(code, MfaType.EMAIL_CODE)) {
        is ClerkResult.Success -> result.value
        is ClerkResult.Failure -> null
    }

private suspend fun signedIn(
    provider: SignInProvider,
    nowEpochMs: Long,
): Pair<SignInOutcome, GardenerSession?> {
    val session = gardenerSessionFromClerk(provider, nowEpochMs)
    return if (session == null) SignInOutcome.Failed to null else SignInOutcome.SignedIn to session
}

/**
 * Builds the phone session from the Clerk user and session token. [nowEpochMs] is the phone clock.
 *
 * @param nowEpochMs - the instant the Clerk session was read
 */
internal suspend fun gardenerSessionFromClerk(
    provider: SignInProvider,
    nowEpochMs: Long,
): GardenerSession? {
    val userId = Clerk.userFlow.value?.id ?: return null
    val token = clerkSessionToken() ?: return null
    return clerkGardenerSession(userId, token, provider, nowEpochMs)
}

private suspend fun clerkSessionToken(): String? =
    when (val result = Clerk.auth.getToken()) {
        is ClerkResult.Success -> result.value.takeIf { it.isNotBlank() && it != LOCAL_ACCESS_TOKEN }
        is ClerkResult.Failure -> null
    }
