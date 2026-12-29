package app.trellis.android.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import app.trellis.COVER_ACTION_SEED
import app.trellis.COVER_EMAIL_HEIGHT
import app.trellis.COVER_GOOGLE_HEIGHT
import app.trellis.COVER_GOOGLE_WIDTH
import app.trellis.COVER_HEADING_FONT
import app.trellis.COVER_NOTE
import app.trellis.COVER_NOTE_GAP
import app.trellis.CoverNotice
import app.trellis.CoverStep
import app.trellis.android.R
import app.trellis.android.journal.CoverHandLabel
import app.trellis.android.journal.CoverHandNote
import app.trellis.android.journal.CoverInkButton
import app.trellis.android.journal.CoverInkLink
import app.trellis.android.journal.CoverPlace
import app.trellis.android.journal.aboveKeyboard
import app.trellis.android.journal.coverBox
import app.trellis.android.journal.heightPx
import app.trellis.android.journal.journalColors
import app.trellis.android.journal.placed
import app.trellis.android.journal.widthPx
import app.trellis.coverPaperLength

@Composable
internal fun CoverNotePage(
    form: CoverForm,
    actions: CoverActions,
    place: CoverPlace,
) {
    val paperWidth = place.paperWidth
    val gap = with(LocalDensity.current) { coverPaperLength(COVER_NOTE_GAP, paperWidth).toDp() }
    Column(
        modifier = Modifier.coverBox(place.placed(COVER_NOTE)),
        verticalArrangement = Arrangement.spacedBy(gap),
    ) {
        CoverHandLabel(
            text = noteTitle(form.state.step),
            sizePx = coverPaperLength(COVER_HEADING_FONT, paperWidth),
            color = journalColors().ink,
        )
        noteBody(form)?.let { CoverHandNote(text = it, paperWidth = paperWidth, color = journalColors().ink) }
        noteField(form = form, actions = actions)?.let { field ->
            CoverField(
                field = field,
                paperWidth = paperWidth,
                modifier = Modifier.fillMaxWidth().heightPx(coverPaperLength(COVER_EMAIL_HEIGHT, paperWidth)),
            )
        }
        CoverInkButton(
            label = noteAction(form.state.step),
            paperWidth = paperWidth,
            seed = COVER_ACTION_SEED,
            onClick = actions.onSubmit,
            modifier =
                Modifier
                    .aboveKeyboard()
                    .widthPx(coverPaperLength(COVER_GOOGLE_WIDTH, paperWidth))
                    .heightPx(coverPaperLength(COVER_GOOGLE_HEIGHT, paperWidth)),
        )
        form.state.notice?.let { CoverNoticeText(notice = it, paperWidth = paperWidth) }
        CoverInkLink(
            text = stringResource(R.string.back_to_sign_in),
            paperWidth = paperWidth,
            onClick = { actions.onTurnTo(CoverStep.SignIn) },
        )
    }
}

@Composable
internal fun CoverNoticeText(
    notice: CoverNotice,
    paperWidth: Float,
) {
    CoverHandNote(
        text = noticeText(notice),
        paperWidth = paperWidth,
        color = journalColors().mute,
        modifier = Modifier.semantics { liveRegion = LiveRegionMode.Polite },
    )
}

@Composable
private fun noteTitle(step: CoverStep): String =
    stringResource(
        when (step) {
            CoverStep.ForgotPassword -> R.string.reset_title
            CoverStep.ChoosePassword -> R.string.new_password_title
            else -> R.string.check_email_title
        },
    )

@Composable
private fun noteBody(form: CoverForm): String? =
    when (form.state.step) {
        CoverStep.ForgotPassword -> stringResource(R.string.reset_note)
        CoverStep.ResetSent -> stringResource(R.string.reset_sent_note, form.email.trim())
        CoverStep.ConfirmationSent -> stringResource(R.string.confirmation_sent_note, form.email.trim())
        else -> null
    }

@Composable
private fun noteField(
    form: CoverForm,
    actions: CoverActions,
): CoverFieldInput? =
    when (form.state.step) {
        CoverStep.ForgotPassword -> {
            emailField(form = form, actions = actions)
        }

        CoverStep.ChoosePassword -> {
            passwordField(form = form, actions = actions, placeholder = stringResource(R.string.new_password))
        }

        else -> {
            null
        }
    }

@Composable
private fun noteAction(step: CoverStep): String =
    stringResource(
        when (step) {
            CoverStep.ForgotPassword -> R.string.reset_send
            CoverStep.ChoosePassword -> R.string.save_password
            else -> R.string.send_again
        },
    )

@Composable
private fun noticeText(notice: CoverNotice): String =
    stringResource(
        when (notice) {
            CoverNotice.SignInFailed -> R.string.sign_in_failed
            CoverNotice.LoginMismatch -> R.string.notice_login_mismatch
            CoverNotice.AddressInUse -> R.string.notice_address_in_use
            CoverNotice.EmailNotSent -> R.string.notice_email_not_sent
            CoverNotice.TryAgain -> R.string.notice_try_again
            CoverNotice.Unreachable -> R.string.notice_unreachable
            CoverNotice.AddressNeeded -> R.string.notice_address_needed
            CoverNotice.PasswordNeeded -> R.string.notice_password_needed
            CoverNotice.PasswordTooWeak -> R.string.notice_password_weak
            CoverNotice.PasswordUnchanged -> R.string.notice_password_unchanged
            CoverNotice.LinkSpent -> R.string.notice_link_spent
            CoverNotice.SentAgain -> R.string.notice_sent_again
            CoverNotice.WaitToSend -> R.string.notice_wait_to_send
        },
    )
