package app.trellis.android.screens

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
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
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.TextUnitType
import app.trellis.COVER_ACTION_BOTTOM
import app.trellis.COVER_ACTION_FONT
import app.trellis.COVER_ACTION_LEFT
import app.trellis.COVER_ACTION_PAD_X
import app.trellis.COVER_ACTION_SEED
import app.trellis.COVER_ACTION_TOP
import app.trellis.COVER_CODE_TOP
import app.trellis.COVER_CREATE_RIGHT
import app.trellis.COVER_EMAIL_BOTTOM
import app.trellis.COVER_EMAIL_LEFT
import app.trellis.COVER_EMAIL_RIGHT
import app.trellis.COVER_EMAIL_SEED
import app.trellis.COVER_EMAIL_TOP
import app.trellis.COVER_FAIL_TOP
import app.trellis.COVER_FIELD_FONT
import app.trellis.COVER_FIELD_INSET
import app.trellis.COVER_GOOGLE_BOTTOM
import app.trellis.COVER_GOOGLE_FONT
import app.trellis.COVER_GOOGLE_LEFT
import app.trellis.COVER_GOOGLE_RIGHT
import app.trellis.COVER_GOOGLE_SEED
import app.trellis.COVER_GOOGLE_TOP
import app.trellis.COVER_GROUP_BOTTOM
import app.trellis.COVER_GROUP_LEFT
import app.trellis.COVER_GROUP_RIGHT
import app.trellis.COVER_GROUP_TOP
import app.trellis.COVER_LEAF_BOTTOM
import app.trellis.COVER_LEAF_LEFT
import app.trellis.COVER_LEAF_RIGHT
import app.trellis.COVER_LEAF_TOP
import app.trellis.COVER_LINK_DROP
import app.trellis.COVER_LINK_FONT
import app.trellis.COVER_LINK_LEFT
import app.trellis.COVER_LINK_RISE
import app.trellis.COVER_LINK_TOP
import app.trellis.COVER_OR_BOTTOM
import app.trellis.COVER_OR_FONT
import app.trellis.COVER_OR_LEFT
import app.trellis.COVER_OR_LIFT
import app.trellis.COVER_OR_RIGHT
import app.trellis.COVER_OR_TOP
import app.trellis.COVER_OR_WORD_HEIGHT
import app.trellis.COVER_PASSWORD_BOTTOM
import app.trellis.COVER_PASSWORD_SEED
import app.trellis.COVER_PASSWORD_TOP
import app.trellis.COVER_SIGN_RIGHT
import app.trellis.COVER_SLOGAN_FONT
import app.trellis.COVER_SLOGAN_LEFT
import app.trellis.COVER_SLOGAN_RISE
import app.trellis.COVER_SLOGAN_SHIFT
import app.trellis.COVER_SLOGAN_TOP
import app.trellis.COVER_TITLE_FONT
import app.trellis.COVER_TITLE_LEFT
import app.trellis.COVER_TITLE_RISE
import app.trellis.COVER_TITLE_SHIFT
import app.trellis.COVER_TITLE_TOP
import app.trellis.COVER_UNDERLINE_BOTTOM
import app.trellis.android.R
import app.trellis.android.journal.COVER_MARK_HEIGHT
import app.trellis.android.journal.COVER_MARK_LEFT
import app.trellis.android.journal.COVER_MARK_SIDE
import app.trellis.android.journal.COVER_MARK_TOP
import app.trellis.android.journal.COVER_MARK_WIDTH
import app.trellis.android.journal.CoverAccountLink
import app.trellis.android.journal.CoverButtonDraw
import app.trellis.android.journal.CoverCircledButton
import app.trellis.android.journal.CoverHandDrawnBox
import app.trellis.android.journal.CoverHandText
import app.trellis.android.journal.CoverLeaf
import app.trellis.android.journal.CoverLinkDraw
import app.trellis.android.journal.CoverOrDivider
import app.trellis.android.journal.Handwritten
import app.trellis.android.journal.JournalScaffold
import app.trellis.android.journal.coverFieldInk
import app.trellis.android.journal.coverGroupInk
import app.trellis.android.journal.journalColors
import app.trellis.coverPaperX
import app.trellis.coverPaperY
import app.trellis.coverScale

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

private data class CoverPaper(
    val scale: Float,
    val density: Float,
)

@Composable
fun CoverScreen(
    form: CoverForm,
    actions: CoverActions,
) {
    JournalScaffold(scroll = false, foot = false, ruled = false, contentInset = false) {
        CoverPaperPage(form = form, actions = actions)
    }
}

@Composable
private fun CoverPaperPage(
    form: CoverForm,
    actions: CoverActions,
) {
    BoxWithConstraints(modifier = Modifier.fillMaxSize()) {
        val density = LocalDensity.current.density
        val paper = CoverPaper(scale = coverScale(constraints.maxWidth.toFloat()), density = density)
        CoverMasthead(paper)
        CoverGoogle(paper = paper, onGoogle = actions.onGoogle)
        CoverOr(paper)
        CoverEmailGroup(form = form, actions = actions, paper = paper)
        if (!form.needsCode) {
            CoverModeLink(form = form, paper = paper, onSwitch = actions.onSwitchMode)
        }
        if (form.failed) {
            CoverFail(paper)
        }
    }
}

@Composable
private fun CoverMasthead(paper: CoverPaper) {
    val colors = journalColors()
    val leafHeight = paper.px(COVER_LEAF_BOTTOM - COVER_LEAF_TOP + 1f)
    val leafWidth = paper.px(COVER_LEAF_RIGHT - COVER_LEAF_LEFT + 1f)
    val markWide = COVER_MARK_SIDE * leafWidth / COVER_MARK_WIDTH
    val markTall = COVER_MARK_SIDE * leafHeight / COVER_MARK_HEIGHT
    CoverLeaf(
        modifier =
            Modifier
                .offset(
                    x =
                        paper.dp(
                            coverPaperX(COVER_LEAF_LEFT, paper.scale) -
                                COVER_MARK_LEFT * markWide / COVER_MARK_SIDE,
                        ),
                    y =
                        paper.dp(
                            coverPaperY(COVER_LEAF_TOP, paper.scale) -
                                COVER_MARK_TOP * markTall / COVER_MARK_SIDE,
                        ),
                ).width(paper.dp(markWide))
                .height(paper.dp(markTall)),
    )
    CoverHandText(
        text = stringResource(R.string.app_name),
        size = paper.font(COVER_TITLE_FONT),
        color = colors.leaf,
        modifier =
            Modifier.offset(
                x = paper.dp(coverPaperX(COVER_TITLE_LEFT - COVER_TITLE_SHIFT, paper.scale)),
                y = paper.dp(coverPaperY(COVER_TITLE_TOP - COVER_TITLE_RISE, paper.scale)),
            ),
    )
    CoverHandText(
        text = stringResource(R.string.cover_slogan),
        size = paper.font(COVER_SLOGAN_FONT),
        color = colors.leaf,
        modifier =
            Modifier.offset(
                x = paper.dp(coverPaperX(COVER_SLOGAN_LEFT - COVER_SLOGAN_SHIFT, paper.scale)),
                y = paper.dp(coverPaperY(COVER_SLOGAN_TOP - COVER_SLOGAN_RISE, paper.scale)),
            ),
    )
}

@Composable
private fun CoverGoogle(
    paper: CoverPaper,
    onGoogle: () -> Unit,
) {
    CoverCircledButton(
        label = stringResource(R.string.sign_in_google),
        onClick = onGoogle,
        draw =
            CoverButtonDraw(
                seed = COVER_GOOGLE_SEED,
                scale = paper.scale,
                fontSize = paper.font(COVER_GOOGLE_FONT),
                padX = paper.dp(0f),
                hug = false,
            ),
        modifier = paper.box(COVER_GOOGLE_LEFT, COVER_GOOGLE_TOP, COVER_GOOGLE_RIGHT, COVER_GOOGLE_BOTTOM),
    )
}

@Composable
private fun CoverOr(paper: CoverPaper) {
    val orHeight = COVER_OR_WORD_HEIGHT
    val orTop = COVER_OR_TOP - (orHeight - (COVER_OR_BOTTOM - COVER_OR_TOP + 1f)) / 2f - COVER_OR_LIFT
    CoverOrDivider(
        scale = paper.scale,
        fontSize = paper.font(COVER_OR_FONT),
        modifier = paper.box(COVER_OR_LEFT, orTop, COVER_OR_RIGHT, orTop + orHeight - 1f),
    )
}

@Composable
private fun CoverEmailGroup(
    form: CoverForm,
    actions: CoverActions,
    paper: CoverPaper,
) {
    val colors = journalColors()
    CoverHandDrawnBox(
        ink = coverGroupInk(scale = paper.scale, color = colors.leaf),
        modifier = paper.box(COVER_GROUP_LEFT, COVER_GROUP_TOP, COVER_GROUP_RIGHT, COVER_GROUP_BOTTOM),
    ) {}
    if (form.needsCode) {
        CoverCode(form = form, actions = actions, paper = paper)
    } else {
        CoverField(
            field =
                CoverFieldInput(
                    value = form.email,
                    placeholder = stringResource(R.string.sign_in_email),
                    keyboard = KeyboardType.Email,
                    onValue = actions.onEmail,
                ),
            place = CoverFieldPlace(paper = paper, seed = COVER_EMAIL_SEED, top = COVER_EMAIL_TOP, bottom = COVER_EMAIL_BOTTOM),
        )
        CoverField(
            field =
                CoverFieldInput(
                    value = form.password,
                    placeholder = stringResource(R.string.sign_in_password),
                    keyboard = KeyboardType.Password,
                    onValue = actions.onPassword,
                ),
            place =
                CoverFieldPlace(
                    paper = paper,
                    seed = COVER_PASSWORD_SEED,
                    top = COVER_PASSWORD_TOP,
                    bottom = COVER_PASSWORD_BOTTOM,
                ),
        )
        CoverAction(form = form, actions = actions, paper = paper)
    }
}

@Composable
private fun CoverCode(
    form: CoverForm,
    actions: CoverActions,
    paper: CoverPaper,
) {
    CoverField(
        field =
            CoverFieldInput(
                value = form.code,
                placeholder = stringResource(R.string.sign_in_code),
                keyboard = KeyboardType.Number,
                onValue = actions.onCode,
            ),
        place = CoverFieldPlace(paper = paper, seed = COVER_EMAIL_SEED, top = COVER_CODE_TOP, bottom = COVER_EMAIL_BOTTOM),
    )
    CoverCircledButton(
        label = stringResource(R.string.sign_in_verify),
        onClick = actions.onVerify,
        draw =
            CoverButtonDraw(
                seed = COVER_ACTION_SEED,
                scale = paper.scale,
                fontSize = paper.font(COVER_ACTION_FONT),
                padX = paper.dp(COVER_ACTION_PAD_X * paper.scale),
                hug = true,
            ),
        modifier =
            Modifier
                .offset(
                    x = paper.dp(coverPaperX(COVER_ACTION_LEFT, paper.scale)),
                    y = paper.dp(coverPaperY(COVER_ACTION_TOP, paper.scale)),
                ).height(paper.dp((COVER_ACTION_BOTTOM - COVER_ACTION_TOP + 1f) * paper.scale)),
    )
}

@Composable
private fun CoverAction(
    form: CoverForm,
    actions: CoverActions,
    paper: CoverPaper,
) {
    val creating = form.creatingAccount
    val right = if (creating) COVER_CREATE_RIGHT else COVER_SIGN_RIGHT
    CoverCircledButton(
        label = stringResource(if (creating) R.string.create_account else R.string.sign_in),
        onClick = if (creating) actions.onCreateAccount else actions.onSignIn,
        draw =
            CoverButtonDraw(
                seed = COVER_ACTION_SEED,
                scale = paper.scale,
                fontSize = paper.font(COVER_ACTION_FONT),
                padX = paper.dp(COVER_ACTION_PAD_X * paper.scale),
                hug = false,
            ),
        modifier = paper.box(COVER_ACTION_LEFT, COVER_ACTION_TOP, right, COVER_ACTION_BOTTOM),
    )
}

private data class CoverFieldInput(
    val value: String,
    val placeholder: String,
    val keyboard: KeyboardType,
    val onValue: (String) -> Unit,
)

private data class CoverFieldPlace(
    val paper: CoverPaper,
    val seed: Float,
    val top: Float,
    val bottom: Float,
)

@Composable
private fun CoverField(
    field: CoverFieldInput,
    place: CoverFieldPlace,
) {
    val colors = journalColors()
    val hidden = field.keyboard == KeyboardType.Password
    val paper = place.paper
    CoverHandDrawnBox(
        ink = coverFieldInk(seed = place.seed, scale = paper.scale, color = colors.ink),
        modifier = paper.box(COVER_EMAIL_LEFT, place.top, COVER_EMAIL_RIGHT, place.bottom),
    ) {
        BasicTextField(
            value = field.value,
            onValueChange = field.onValue,
            textStyle =
                TextStyle(
                    fontFamily = Handwritten,
                    fontSize = paper.font(COVER_FIELD_FONT),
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
                    .padding(horizontal = paper.dp(COVER_FIELD_INSET * paper.scale)),
            decorationBox = { inner ->
                if (field.value.isEmpty()) {
                    CoverHandText(field.placeholder, size = paper.font(COVER_FIELD_FONT), color = colors.mute)
                }
                inner()
            },
        )
    }
}

@Composable
private fun CoverModeLink(
    form: CoverForm,
    paper: CoverPaper,
    onSwitch: () -> Unit,
) {
    CoverAccountLink(
        text =
            stringResource(
                if (form.creatingAccount) R.string.sign_in_have_account else R.string.sign_in_need_account,
            ),
        onClick = onSwitch,
        draw =
            CoverLinkDraw(
                scale = paper.scale,
                fontSize = paper.font(COVER_LINK_FONT),
                underlineTop =
                    paper.dp(
                        (app.trellis.COVER_UNDERLINE_TOP - (COVER_LINK_TOP - COVER_LINK_RISE) + COVER_LINK_DROP) *
                            paper.scale,
                    ),
            ),
        modifier =
            Modifier
                .offset(
                    x = paper.dp(coverPaperX(COVER_LINK_LEFT, paper.scale)),
                    y = paper.dp(coverPaperY(COVER_LINK_TOP - COVER_LINK_RISE, paper.scale)),
                ).height(
                    paper.dp((COVER_UNDERLINE_BOTTOM - COVER_LINK_TOP + COVER_LINK_RISE + 1f) * paper.scale),
                ),
    )
}

@Composable
private fun CoverFail(paper: CoverPaper) {
    CoverHandText(
        text = stringResource(R.string.sign_in_failed),
        size = paper.font(COVER_SLOGAN_FONT),
        color = journalColors().mute,
        modifier =
            Modifier.offset(
                x = paper.dp(coverPaperX(COVER_LINK_LEFT, paper.scale)),
                y = paper.dp(coverPaperY(COVER_FAIL_TOP, paper.scale)),
            ),
    )
}

private fun CoverPaper.px(drawing: Float): Float = drawing * scale

private fun CoverPaper.dp(pixels: Float): Dp = Dp(pixels / density)

private fun CoverPaper.font(drawingPx: Float): TextUnit = TextUnit(drawingPx * scale / density, TextUnitType.Sp)

private fun CoverPaper.box(
    left: Float,
    top: Float,
    right: Float,
    bottom: Float,
): Modifier =
    Modifier
        .offset(
            x = dp(coverPaperX(left, scale)),
            y = dp(coverPaperY(top, scale)),
        ).width(dp((right - left + 1f) * scale))
        .height(dp((bottom - top + 1f) * scale))
