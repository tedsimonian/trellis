package app.trellis.android.screens

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.res.stringResource
import app.trellis.COVER_ACTION_SEED
import app.trellis.COVER_CREATE
import app.trellis.COVER_CREATE_LINK
import app.trellis.COVER_CREATE_UNDERLINE
import app.trellis.COVER_DIVIDER
import app.trellis.COVER_DRAWING_PAPER_HEIGHT
import app.trellis.COVER_DRAWING_PAPER_WIDTH
import app.trellis.COVER_EMAIL
import app.trellis.COVER_FORGOT
import app.trellis.COVER_GOOGLE
import app.trellis.COVER_GOOGLE_SEED
import app.trellis.COVER_GROUP
import app.trellis.COVER_GROUP_CORNER
import app.trellis.COVER_GROUP_SEED
import app.trellis.COVER_PASSWORD
import app.trellis.COVER_SIGN_IN
import app.trellis.COVER_SIGN_IN_LINK
import app.trellis.COVER_SIGN_IN_UNDERLINE
import app.trellis.COVER_SLOGAN
import app.trellis.COVER_SLOGAN_FONT
import app.trellis.COVER_TITLE
import app.trellis.COVER_TITLE_FONT
import app.trellis.CoverNotice
import app.trellis.CoverState
import app.trellis.CoverStep
import app.trellis.android.R
import app.trellis.android.journal.CoverAccountLink
import app.trellis.android.journal.CoverHandLabel
import app.trellis.android.journal.CoverInkButton
import app.trellis.android.journal.CoverInkLink
import app.trellis.android.journal.CoverOrDivider
import app.trellis.android.journal.CoverPlace
import app.trellis.android.journal.CoverStrokeRoundRect
import app.trellis.android.journal.CoverTrellisLeaf
import app.trellis.android.journal.CoverUnderline
import app.trellis.android.journal.JournalScaffold
import app.trellis.android.journal.aboveKeyboard
import app.trellis.android.journal.coverAt
import app.trellis.android.journal.coverBox
import app.trellis.android.journal.heightPx
import app.trellis.android.journal.journalColors
import app.trellis.android.journal.placed
import app.trellis.coverDrop
import app.trellis.coverNoticeBox
import app.trellis.coverPaperBox
import app.trellis.coverPaperHeight
import app.trellis.coverPaperLength

data class CoverForm(
    val email: String,
    val password: String,
    val state: CoverState,
    val offersEmail: Boolean,
) {
    val creatingAccount: Boolean get() = state.step == CoverStep.CreateAccount
}

data class CoverActions(
    val onEmail: (String) -> Unit,
    val onPassword: (String) -> Unit,
    val onGoogle: () -> Unit,
    val onSubmit: () -> Unit,
    val onTurnTo: (CoverStep) -> Unit,
)

@Composable
fun CoverScreen(
    form: CoverForm,
    actions: CoverActions,
) {
    val focus = LocalFocusManager.current
    val submitAndPutKeyboardAway = {
        focus.clearFocus()
        actions.onSubmit()
    }
    JournalScaffold(
        scroll = false,
        foot = false,
        ruled = false,
        contentInset = false,
        paperAspect = COVER_DRAWING_PAPER_HEIGHT / COVER_DRAWING_PAPER_WIDTH,
    ) {
        CoverPaperPage(form = form, actions = actions.copy(onSubmit = submitAndPutKeyboardAway))
    }
}

@Composable
private fun CoverPaperPage(
    form: CoverForm,
    actions: CoverActions,
) {
    BoxWithConstraints(modifier = Modifier.fillMaxSize()) {
        val place = CoverPlace(paperWidth = constraints.maxWidth.toFloat())
        val drop = coverPaperLength(coverDrop(form.offersEmail), place.paperWidth)
        Box(
            modifier =
                Modifier
                    .verticalScroll(rememberScrollState())
                    .fillMaxWidth()
                    .heightPx(coverPaperHeight(place.paperWidth))
                    .coverAt(left = 0f, top = drop),
        ) {
            CoverTrellisLeaf(paperWidth = place.paperWidth)
            CoverMasthead(place)
            when (form.state.step) {
                CoverStep.SignIn, CoverStep.CreateAccount -> CoverSignIn(form = form, actions = actions, place = place)
                else -> CoverNotePage(form = form, actions = actions, place = place)
            }
        }
    }
}

@Composable
private fun CoverSignIn(
    form: CoverForm,
    actions: CoverActions,
    place: CoverPlace,
) {
    CoverGoogle(place = place, onGoogle = actions.onGoogle)
    if (form.offersEmail) {
        CoverDivider(place)
        CoverEmailGroup(form = form, actions = actions, place = place)
        CoverModeLink(form = form, place = place, onTurnTo = actions.onTurnTo)
        if (!form.creatingAccount) {
            CoverForgotLink(place = place, onForgot = { actions.onTurnTo(CoverStep.ForgotPassword) })
        }
    }
    form.state.notice?.let { CoverSignInNotice(notice = it, form = form, place = place) }
}

@Composable
private fun CoverForgotLink(
    place: CoverPlace,
    onForgot: () -> Unit,
) {
    Box(
        modifier = Modifier.coverBox(place.placed(COVER_FORGOT)),
        contentAlignment = Alignment.TopEnd,
    ) {
        CoverInkLink(
            text = stringResource(R.string.forgot_password),
            paperWidth = place.paperWidth,
            onClick = onForgot,
        )
    }
}

@Composable
private fun CoverMasthead(place: CoverPlace) {
    val colors = journalColors()
    val title = coverPaperBox(COVER_TITLE, place.paperWidth)
    val slogan = coverPaperBox(COVER_SLOGAN, place.paperWidth)
    CoverHandLabel(
        text = stringResource(R.string.app_name),
        sizePx = coverPaperLength(COVER_TITLE_FONT, place.paperWidth),
        color = colors.leaf,
        modifier = Modifier.coverAt(title.left, title.top),
    )
    CoverHandLabel(
        text = stringResource(R.string.cover_slogan),
        sizePx = coverPaperLength(COVER_SLOGAN_FONT, place.paperWidth),
        color = colors.leaf,
        modifier = Modifier.coverAt(slogan.left, slogan.top),
    )
}

@Composable
private fun CoverGoogle(
    place: CoverPlace,
    onGoogle: () -> Unit,
) {
    CoverInkButton(
        label = stringResource(R.string.sign_in_google),
        paperWidth = place.paperWidth,
        seed = COVER_GOOGLE_SEED,
        onClick = onGoogle,
        modifier = Modifier.coverBox(place.placed(COVER_GOOGLE)),
    )
}

@Composable
private fun CoverDivider(place: CoverPlace) {
    val divider = place.placed(COVER_DIVIDER)
    CoverOrDivider(
        paperWidth = place.paperWidth,
        modifier = Modifier.coverBox(divider),
    )
}

@Composable
private fun CoverEmailGroup(
    form: CoverForm,
    actions: CoverActions,
    place: CoverPlace,
) {
    CoverStrokeRoundRect(
        paperWidth = place.paperWidth,
        corner = COVER_GROUP_CORNER,
        seed = COVER_GROUP_SEED,
        color = journalColors().leaf,
        modifier = Modifier.coverBox(place.placed(COVER_GROUP)),
    )
    CoverField(
        field = emailField(form = form, actions = actions),
        paperWidth = place.paperWidth,
        modifier = Modifier.coverBox(place.placed(COVER_EMAIL)),
    )
    CoverField(
        field =
            passwordField(
                form = form,
                actions = actions,
                placeholder = stringResource(R.string.sign_in_password),
            ),
        paperWidth = place.paperWidth,
        modifier = Modifier.coverBox(place.placed(COVER_PASSWORD)),
    )
    CoverAction(form = form, actions = actions, place = place)
}

@Composable
private fun CoverAction(
    form: CoverForm,
    actions: CoverActions,
    place: CoverPlace,
) {
    val creating = form.creatingAccount
    CoverInkButton(
        label = stringResource(if (creating) R.string.create_account else R.string.sign_in),
        paperWidth = place.paperWidth,
        seed = COVER_ACTION_SEED,
        onClick = actions.onSubmit,
        modifier = Modifier.coverBox(place.placed(if (creating) COVER_CREATE else COVER_SIGN_IN)).aboveKeyboard(),
    )
}

@Composable
private fun CoverModeLink(
    form: CoverForm,
    place: CoverPlace,
    onTurnTo: (CoverStep) -> Unit,
) {
    val creating = form.creatingAccount
    val link = if (creating) COVER_CREATE_LINK else COVER_SIGN_IN_LINK
    val underline = if (creating) COVER_CREATE_UNDERLINE else COVER_SIGN_IN_UNDERLINE
    val placed = coverPaperBox(link, place.paperWidth)
    CoverAccountLink(
        text =
            stringResource(
                if (creating) R.string.sign_in_have_account else R.string.sign_in_need_account,
            ),
        paperWidth = place.paperWidth,
        onClick = { onTurnTo(if (creating) CoverStep.SignIn else CoverStep.CreateAccount) },
        modifier = Modifier.coverAt(placed.left, placed.top),
    )
    CoverUnderline(
        paperWidth = place.paperWidth,
        modifier = Modifier.coverBox(place.placed(underline)),
    )
}

@Composable
private fun CoverSignInNotice(
    notice: CoverNotice,
    form: CoverForm,
    place: CoverPlace,
) {
    val above =
        when {
            !form.offersEmail -> COVER_GOOGLE
            form.creatingAccount -> COVER_CREATE_UNDERLINE
            else -> COVER_SIGN_IN_UNDERLINE
        }
    Box(modifier = Modifier.coverBox(place.placed(coverNoticeBox(above)))) {
        CoverNoticeText(notice = notice, paperWidth = place.paperWidth)
    }
}
