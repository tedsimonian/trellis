package app.trellis.android

import android.content.Context
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import app.trellis.BuildKind
import app.trellis.CoverEntry
import app.trellis.CoverNotice
import app.trellis.CoverState
import app.trellis.CoverStep
import app.trellis.EmailAccounts
import app.trellis.EmailAnswer
import app.trellis.EmailLogin
import app.trellis.EmailOutcome
import app.trellis.GardenerSession
import app.trellis.PartialPublicEnv
import app.trellis.android.garden.AndroidEmailProofs
import app.trellis.android.garden.GooglePkce
import app.trellis.android.garden.PhonePkce
import app.trellis.android.garden.SignInOutcome
import app.trellis.coverAfter
import app.trellis.offersEmailSignIn
import app.trellis.openingCover
import app.trellis.platformHttpCall
import app.trellis.submitCover
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.time.Instant

class CoverDesk(
    private val google: GooglePkce,
    private val accounts: EmailAccounts?,
) : ViewModel() {
    val offersEmail: Boolean = accounts != null

    var email by mutableStateOf("")

    var password by mutableStateOf("")

    var state by mutableStateOf(openingCover())
        private set

    var arrived by mutableStateOf<GardenerSession?>(null)
        private set

    private var recovered: GardenerSession? = null
    private var asking = false
    private val signInOpen: Boolean get() = asking || google.pageOpen

    val choosingPassword: Boolean get() = state.step == CoverStep.ChoosePassword

    val onFirstPage: Boolean get() = state.step == CoverStep.SignIn

    /**
     * Turns to another page of the cover. A reset session nobody finished with is dropped.
     */
    fun turnTo(step: CoverStep) {
        if (step == CoverStep.ForgotPassword || choosingPassword) password = ""
        recovered = null
        state = CoverState(step, notice = null)
    }

    /**
     * Turns back to a blank first page, so the next person at this phone does not meet the last
     * one's email.
     */
    fun startOver() {
        email = ""
        password = ""
        turnTo(CoverStep.SignIn)
    }

    fun clearArrived() {
        arrived = null
    }

    /**
     * Starts Google sign-in. Answers the address to open, or null when there is nothing to open: this
     * build has no Supabase keys, or a sign-in is open already and a second one would make it fail.
     */
    fun startGoogle(): String? {
        if (signInOpen) return null
        val address = google.start()
        if (address == null) showGoogleFailed()
        return address
    }

    /**
     * Lets the cover take taps again. The browser never says that a gardener left Google's page
     * without finishing, so the app calls this whenever it is back in front.
     */
    fun leaveGoogle() = google.leavePage()

    /**
     * Sends this page. A second tap waits for the first answer, so it cannot send a second email.
     */
    fun submit() {
        if (signInOpen) return
        val signIn = accounts ?: return
        val entry = CoverEntry(state.step, EmailLogin(email, password), recovered)
        ask { submitCover(signIn, entry, nowMs()) }
    }

    /**
     * Opens a sign-in callback. An email link is tried first, and what it leaves belongs to Google
     * when Google was asked.
     */
    fun openCallback(callback: String) {
        if (!google.isCallback(callback)) return
        ask {
            val opened = accounts?.openLink(callback, nowMs())
            val forGoogle = opened?.outcome == EmailOutcome.NotAnEmailLink && google.asked
            if (opened == null || forGoogle) finishGoogle(callback) else opened
        }
    }

    private fun ask(request: () -> EmailAnswer) {
        asking = true
        viewModelScope.launch {
            val answer = withContext(Dispatchers.IO) { request() }
            asking = false
            settle(answer)
        }
    }

    private fun settle(answer: EmailAnswer) {
        state = coverAfter(state.step, answer.outcome)
        when (answer.outcome) {
            EmailOutcome.SignedIn -> {
                startOver()
                arrived = answer.session
            }

            EmailOutcome.ChooseNewPassword -> {
                password = ""
                recovered = answer.session
            }

            else -> {}
        }
    }

    private fun finishGoogle(callback: String): EmailAnswer {
        val (outcome, session) = google.finish(callback, nowMs())
        return EmailAnswer(
            if (outcome == SignInOutcome.SignedIn) EmailOutcome.SignedIn else EmailOutcome.Failed,
            session,
        )
    }

    private fun showGoogleFailed() {
        state = CoverState(state.step, CoverNotice.SignInFailed)
    }
}

fun coverDesk(
    context: Context,
    env: PartialPublicEnv,
): CoverDesk {
    val http = platformHttpCall()
    val build = if (BuildConfig.DEBUG) BuildKind.Test else BuildKind.Shipped
    val accounts =
        if (offersEmailSignIn(env, build)) {
            EmailAccounts(env, http, AndroidEmailProofs(context.applicationContext), PhonePkce)
        } else {
            null
        }
    return CoverDesk(GooglePkce(env, http), accounts)
}

private fun nowMs(): Long = Instant.now().toEpochMilli()
