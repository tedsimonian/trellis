package app.trellis.android.screens

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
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
import app.trellis.COVER_BODY_FONT
import app.trellis.COVER_EMAIL_SEED
import app.trellis.COVER_FIELD_CORNER
import app.trellis.COVER_FIELD_INSET
import app.trellis.COVER_PASSWORD_SEED
import app.trellis.android.R
import app.trellis.android.journal.CoverHandLabel
import app.trellis.android.journal.CoverStrokeRoundRect
import app.trellis.android.journal.Handwritten
import app.trellis.android.journal.journalColors
import app.trellis.coverPaperLength

internal data class CoverFieldInput(
    val value: String,
    val placeholder: String,
    val keyboard: KeyboardType,
    val seed: Float,
    val onValue: (String) -> Unit,
)

@Composable
internal fun emailField(
    form: CoverForm,
    actions: CoverActions,
): CoverFieldInput =
    CoverFieldInput(
        value = form.email,
        placeholder = stringResource(R.string.sign_in_email),
        keyboard = KeyboardType.Email,
        seed = COVER_EMAIL_SEED,
        onValue = actions.onEmail,
    )

internal fun passwordField(
    form: CoverForm,
    actions: CoverActions,
    placeholder: String,
): CoverFieldInput =
    CoverFieldInput(
        value = form.password,
        placeholder = placeholder,
        keyboard = KeyboardType.Password,
        seed = COVER_PASSWORD_SEED,
        onValue = actions.onPassword,
    )

@Composable
internal fun CoverField(
    field: CoverFieldInput,
    paperWidth: Float,
    modifier: Modifier = Modifier,
) {
    val colors = journalColors()
    val hidden = field.keyboard == KeyboardType.Password
    val fontPx = coverPaperLength(COVER_BODY_FONT, paperWidth)
    val font = with(LocalDensity.current) { fontPx.toSp() }
    Box(modifier = modifier) {
        CoverStrokeRoundRect(
            paperWidth = paperWidth,
            corner = COVER_FIELD_CORNER,
            seed = field.seed,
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
                    .fillMaxWidth()
                    .padding(
                        horizontal =
                            with(LocalDensity.current) {
                                coverPaperLength(COVER_FIELD_INSET, paperWidth).toDp()
                            },
                    ),
            decorationBox = { inner ->
                Box {
                    if (field.value.isEmpty()) {
                        CoverHandLabel(field.placeholder, sizePx = fontPx, color = colors.mute)
                    }
                    inner()
                }
            },
        )
    }
}
