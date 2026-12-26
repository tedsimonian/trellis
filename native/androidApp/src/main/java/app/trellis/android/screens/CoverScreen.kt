package app.trellis.android.screens

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.PlatformTextStyle
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import app.trellis.COVER_ACTION_SEED
import app.trellis.COVER_BODY_FONT
import app.trellis.COVER_CREATE
import app.trellis.COVER_CREATE_LINK
import app.trellis.COVER_CREATE_UNDERLINE
import app.trellis.COVER_CREATE_UNDERLINE_HEIGHT
import app.trellis.COVER_CREATE_UNDERLINE_TOP
import app.trellis.COVER_DIVIDER
import app.trellis.COVER_DRAWING_PAPER_HEIGHT
import app.trellis.COVER_DRAWING_PAPER_WIDTH
import app.trellis.COVER_EMAIL
import app.trellis.COVER_EMAIL_SEED
import app.trellis.COVER_FAILED_GAP
import app.trellis.COVER_FIELD_CORNER
import app.trellis.COVER_FIELD_INSET
import app.trellis.COVER_GOOGLE
import app.trellis.COVER_GOOGLE_SEED
import app.trellis.COVER_GROUP
import app.trellis.COVER_GROUP_CORNER
import app.trellis.COVER_GROUP_SEED
import app.trellis.COVER_PASSWORD
import app.trellis.COVER_PASSWORD_SEED
import app.trellis.COVER_SIGN_IN
import app.trellis.COVER_SIGN_IN_LINK
import app.trellis.COVER_SIGN_IN_LINK_LEFT
import app.trellis.COVER_SIGN_IN_UNDERLINE
import app.trellis.COVER_SIGN_IN_UNDERLINE_HEIGHT
import app.trellis.COVER_SIGN_IN_UNDERLINE_TOP
import app.trellis.COVER_SLOGAN
import app.trellis.COVER_SLOGAN_FONT
import app.trellis.COVER_TITLE
import app.trellis.COVER_TITLE_FONT
import app.trellis.CoverBox
import app.trellis.android.R
import app.trellis.android.journal.CoverAccountLink
import app.trellis.android.journal.CoverHandLabel
import app.trellis.android.journal.CoverInkButton
import app.trellis.android.journal.CoverOrDivider
import app.trellis.android.journal.CoverPlace
import app.trellis.android.journal.CoverStrokeRoundRect
import app.trellis.android.journal.CoverTrellisLeaf
import app.trellis.android.journal.CoverUnderline
import app.trellis.android.journal.Handwritten
import app.trellis.android.journal.JournalScaffold
import app.trellis.android.journal.coverAt
import app.trellis.android.journal.coverBox
import app.trellis.android.journal.journalColors
import app.trellis.android.journal.placed
import app.trellis.coverPaperBox
import app.trellis.coverPaperLength

data class CoverForm(
    val email: String,
    val password: String,
    val code: String,
    val needsCode: Boolean,
    val failed: Boolean,
    val creatingAccount: Boolean,
)

data class CoverActions(
    val onEmail: (String) -> Unit,
    val onPassword: (String) -> Unit,
    val onCode: (String) -> Unit,
    val onGoogle: () -> Unit,
    val onSignIn: () -> Unit,
    val onCreateAccount: () -> Unit,
    val onVerify: () -> Unit,
    val onSwitchMode: () -> Unit,
)

@Composable
fun CoverScreen(
    form: CoverForm,
    actions: CoverActions,
) {
    JournalScaffold(
        scroll = false,
        foot = false,
        ruled = false,
        contentInset = false,
        paperAspect = COVER_DRAWING_PAPER_HEIGHT / COVER_DRAWING_PAPER_WIDTH,
    ) {
        CoverPaperPage(form = form, actions = actions)
    }
}

@Composable
private fun CoverPaperPage(
    form: CoverForm,
    actions: CoverActions,
) {
    BoxWithConstraints(modifier = Modifier.fillMaxSize()) {
        val place = CoverPlace(paperWidth = constraints.maxWidth.toFloat())
        CoverTrellisLeaf(paperWidth = place.paperWidth)
        CoverMasthead(place)
        CoverGoogle(place = place, onGoogle = actions.onGoogle)
        CoverDivider(place)
        CoverEmailGroup(form = form, actions = actions, place = place)
        if (!form.needsCode) {
            CoverModeLink(form = form, place = place, onSwitch = actions.onSwitchMode)
        }
        if (form.failed) {
            CoverFail(form = form, place = place)
        }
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
    if (form.needsCode) {
        CoverCode(form = form, actions = actions, place = place)
    } else {
        CoverField(
            field =
                CoverFieldInput(
                    value = form.email,
                    placeholder = stringResource(R.string.sign_in_email),
                    keyboard = KeyboardType.Email,
                    onValue = actions.onEmail,
                ),
            place = place,
            box = COVER_EMAIL,
            seed = COVER_EMAIL_SEED,
        )
        CoverField(
            field =
                CoverFieldInput(
                    value = form.password,
                    placeholder = stringResource(R.string.sign_in_password),
                    keyboard = KeyboardType.Password,
                    onValue = actions.onPassword,
                ),
            place = place,
            box = COVER_PASSWORD,
            seed = COVER_PASSWORD_SEED,
        )
        CoverAction(form = form, actions = actions, place = place)
    }
}

@Composable
private fun CoverCode(
    form: CoverForm,
    actions: CoverActions,
    place: CoverPlace,
) {
    CoverField(
        field =
            CoverFieldInput(
                value = form.code,
                placeholder = stringResource(R.string.sign_in_code),
                keyboard = KeyboardType.Number,
                onValue = actions.onCode,
            ),
        place = place,
        box = COVER_EMAIL,
        seed = COVER_EMAIL_SEED,
    )
    CoverInkButton(
        label = stringResource(R.string.sign_in_verify),
        paperWidth = place.paperWidth,
        seed = COVER_ACTION_SEED,
        onClick = actions.onVerify,
        modifier = Modifier.coverBox(place.placed(COVER_SIGN_IN)),
    )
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
        onClick = if (creating) actions.onCreateAccount else actions.onSignIn,
        modifier = Modifier.coverBox(place.placed(if (creating) COVER_CREATE else COVER_SIGN_IN)),
    )
}

private data class CoverFieldInput(
    val value: String,
    val placeholder: String,
    val keyboard: KeyboardType,
    val onValue: (String) -> Unit,
)

@Composable
private fun CoverField(
    field: CoverFieldInput,
    place: CoverPlace,
    box: CoverBox,
    seed: Float,
) {
    val colors = journalColors()
    val hidden = field.keyboard == KeyboardType.Password
    val fontPx = coverPaperLength(COVER_BODY_FONT, place.paperWidth)
    val font = with(LocalDensity.current) { fontPx.toSp() }
    Box(modifier = Modifier.coverBox(place.placed(box))) {
        CoverStrokeRoundRect(
            paperWidth = place.paperWidth,
            corner = COVER_FIELD_CORNER,
            seed = seed,
            color = colors.ink,
            modifier = Modifier.fillMaxSize(),
        )
        BasicTextField(
            value = field.value,
            onValueChange = field.onValue,
            textStyle =
                TextStyle(
                    fontFamily = Handwritten,
                    fontSize = font,
                    color = colors.ink,
                    platformStyle = PlatformTextStyle(includeFontPadding = false),
                ),
            cursorBrush = SolidColor(colors.ink),
            visualTransformation = if (hidden) PasswordVisualTransformation() else VisualTransformation.None,
            keyboardOptions = KeyboardOptions(keyboardType = field.keyboard),
            singleLine = true,
            modifier =
                Modifier
                    .align(Alignment.CenterStart)
                    .padding(
                        horizontal =
                            with(LocalDensity.current) {
                                coverPaperLength(COVER_FIELD_INSET, place.paperWidth).toDp()
                            },
                    ),
            decorationBox = { inner ->
                if (field.value.isEmpty()) {
                    CoverHandLabel(field.placeholder, sizePx = fontPx, color = colors.mute)
                }
                inner()
            },
        )
    }
}

@Composable
private fun CoverModeLink(
    form: CoverForm,
    place: CoverPlace,
    onSwitch: () -> Unit,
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
        onClick = onSwitch,
        modifier = Modifier.coverAt(placed.left, placed.top),
    )
    CoverUnderline(
        paperWidth = place.paperWidth,
        modifier = Modifier.coverBox(place.placed(underline)),
    )
}

@Composable
private fun CoverFail(
    form: CoverForm,
    place: CoverPlace,
) {
    val underlineTop =
        if (form.creatingAccount) {
            COVER_CREATE_UNDERLINE_TOP
        } else {
            COVER_SIGN_IN_UNDERLINE_TOP
        }
    val underlineHeight =
        if (form.creatingAccount) {
            COVER_CREATE_UNDERLINE_HEIGHT
        } else {
            COVER_SIGN_IN_UNDERLINE_HEIGHT
        }
    val top = underlineTop + underlineHeight + COVER_FAILED_GAP
    CoverHandLabel(
        text = stringResource(R.string.sign_in_failed),
        sizePx = coverPaperLength(COVER_BODY_FONT, place.paperWidth),
        color = journalColors().mute,
        modifier =
            Modifier.coverAt(
                left = coverPaperLength(COVER_SIGN_IN_LINK_LEFT, place.paperWidth),
                top = coverPaperLength(top, place.paperWidth),
            ),
    )
}
