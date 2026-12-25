package app.trellis.android.garden

import app.trellis.GardenerSession
import app.trellis.SignInProvider
import com.clerk.api.Clerk
import com.clerk.api.auth.types.MfaType
import com.clerk.api.auth.types.VerificationType
import com.clerk.api.network.serialization.ClerkResult
import com.clerk.api.network.serialization.successOrNull
import com.clerk.api.signin.SignIn
import com.clerk.api.signin.sendMfaEmailCode
import com.clerk.api.signin.verifyMfaCode
import com.clerk.api.signup.SignUp
import com.clerk.api.signup.sendCode
import com.clerk.api.signup.verifyCode
import com.clerk.api.sso.OAuthProvider
import com.clerk.api.sso.OAuthResult
import kotlinx.coroutines.flow.first

private const val CLERK_SESSION_MS = 86_400_000L

sealed class ClerkCoverResult {
    data class SignedIn(
        val session: GardenerSession,
    ) : ClerkCoverResult()

    data object NeedsCode : ClerkCoverResult()

    data object Failed : ClerkCoverResult()
}

class ClerkGardenAuth {
    suspend fun signInWith(provider: SignInProvider): ClerkCoverResult {
        if (!ready()) return ClerkCoverResult.Failed
        val oauth = oauthProvider(provider) ?: return ClerkCoverResult.Failed
        val result = Clerk.auth.signInWithOAuth(oauth).valueOrNull() ?: return ClerkCoverResult.Failed
        return finishOAuth(result, provider)
    }

    suspend fun signInWithPassword(
        email: String,
        password: String,
    ): ClerkCoverResult {
        if (!ready()) return ClerkCoverResult.Failed
        val signedIn =
            Clerk.auth
                .signInWithPassword {
                    identifier = email
                    this.password = password
                }.valueOrNull() ?: return ClerkCoverResult.Failed
        return finishPasswordSignIn(signedIn)
    }

    suspend fun createAccount(
        email: String,
        password: String,
    ): ClerkCoverResult {
        if (!ready()) return ClerkCoverResult.Failed
        return startSignUp(email, password)
    }

    suspend fun verifyCode(code: String): ClerkCoverResult {
        val signUp = Clerk.auth.currentSignUp
        if (signUp != null) {
            return finishSignUp(signUp.verifyCode(code, VerificationType.EMAIL).valueOrNull())
        }
        val signIn = Clerk.auth.currentSignIn ?: return ClerkCoverResult.Failed
        return finishPasswordSignIn(signIn.verifyMfaCode(code, MfaType.EMAIL_CODE).valueOrNull())
    }

    suspend fun signOut() {
        if (!clerkConfigured()) return
        Clerk.auth.signOut()
    }

    private suspend fun startSignUp(
        email: String,
        password: String,
    ): ClerkCoverResult {
        val created =
            Clerk.auth
                .signUp {
                    this.email = email
                    this.password = password
                }.valueOrNull() ?: return ClerkCoverResult.Failed
        if (created.status == SignUp.Status.COMPLETE) return signedIn(SignInProvider.Email)
        created.sendCode { this.email = email }.valueOrNull() ?: return ClerkCoverResult.Failed
        return ClerkCoverResult.NeedsCode
    }

    private suspend fun finishPasswordSignIn(signIn: SignIn?): ClerkCoverResult {
        val current = signIn ?: return ClerkCoverResult.Failed
        if (current.status == SignIn.Status.COMPLETE) return signedIn(SignInProvider.Email)
        if (current.status != SignIn.Status.NEEDS_CLIENT_TRUST &&
            current.status != SignIn.Status.NEEDS_SECOND_FACTOR
        ) {
            return ClerkCoverResult.Failed
        }
        val emailFactor =
            current.supportedSecondFactors.orEmpty().firstOrNull { it.strategy == "email_code" }
        current.sendMfaEmailCode(emailAddressId = emailFactor?.emailAddressId).valueOrNull()
            ?: return ClerkCoverResult.Failed
        return ClerkCoverResult.NeedsCode
    }

    private fun finishSignUp(signUp: SignUp?): ClerkCoverResult {
        val current = signUp ?: return ClerkCoverResult.Failed
        if (current.status == SignUp.Status.COMPLETE) return signedIn(SignInProvider.Email)
        return ClerkCoverResult.Failed
    }

    private fun finishOAuth(
        result: OAuthResult,
        provider: SignInProvider,
    ): ClerkCoverResult {
        val complete =
            when (val outcome = result.outcome) {
                is OAuthResult.Outcome.SignIn -> outcome.signIn.status == SignIn.Status.COMPLETE
                is OAuthResult.Outcome.SignUp -> outcome.signUp.status == SignUp.Status.COMPLETE
                else -> false
            }
        if (!complete) return ClerkCoverResult.Failed
        return signedIn(provider)
    }

    private fun signedIn(provider: SignInProvider): ClerkCoverResult {
        val userId = Clerk.user?.id ?: return ClerkCoverResult.Failed
        val now = System.currentTimeMillis()
        return ClerkCoverResult.SignedIn(
            GardenerSession(
                userId = userId,
                accessToken = "local",
                refreshToken = "local",
                expiresAtEpochMs = now + CLERK_SESSION_MS,
                provider = provider,
            ),
        )
    }

    private suspend fun ready(): Boolean {
        if (!clerkConfigured()) return false
        Clerk.isInitialized.first { it }
        return Clerk.initializationError.value == null
    }
}

fun clerkConfigured(): Boolean =
    app.trellis.android.BuildConfig.CLERK_GARDEN_PUBLISHABLE_KEY
        .startsWith("pk_")

private fun oauthProvider(provider: SignInProvider): OAuthProvider? =
    when (provider) {
        SignInProvider.Google -> OAuthProvider.GOOGLE
        SignInProvider.Apple, SignInProvider.Email -> null
    }

private fun <T : Any> ClerkResult<T, *>.valueOrNull(): T? = successOrNull()
