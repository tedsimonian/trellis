package app.trellis.android.screens

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import app.trellis.android.R
import app.trellis.android.journal.BodySize
import app.trellis.android.journal.CoverAccountLink
import app.trellis.android.journal.CoverBoxInk
import app.trellis.android.journal.CoverCircledButton
import app.trellis.android.journal.CoverHandDrawnBox
import app.trellis.android.journal.CoverLeaf
import app.trellis.android.journal.CoverOrDivider
import app.trellis.android.journal.CoverSloganSize
import app.trellis.android.journal.CoverTitleSize
import app.trellis.android.journal.HandText
import app.trellis.android.journal.Handwritten
import app.trellis.android.journal.JournalScaffold
import app.trellis.android.journal.journalColors

private val CoverTopSpace = 144.dp
private val CoverSideInset = 22.dp
private val CoverLeafToTitle = 4.dp
private val CoverSloganToGoogle = 18.dp
private val CoverGoogleToOr = 16.dp
private val CoverOrToGroup = 14.dp
private val CoverGroupToLink = 16.dp
private val CoverFieldGap = 12.dp
private val CoverFieldToButton = 10.dp
private val CoverFieldHeight = 60.dp
private val CoverFailGap = 16.dp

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
    JournalScaffold(scroll = false, foot = false, ruled = false) {
        Column(
            modifier = Modifier.fillMaxSize().padding(horizontal = CoverSideInset),
            horizontalAlignment = Alignment.Start,
        ) {
            CoverHero(onGoogle = actions.onGoogle)
            CoverEmailGroup(form = form, actions = actions)
            if (!form.needsCode) {
                Spacer(Modifier.height(CoverGroupToLink))
                CoverAccountLink(
                    text =
                        stringResource(
                            if (form.creatingAccount) {
                                R.string.sign_in_have_account
                            } else {
                                R.string.sign_in_need_account
                            },
                        ),
                    onClick = actions.onSwitchMode,
                )
            }
            if (form.failed) {
                Spacer(Modifier.height(CoverFailGap))
                HandText(text = stringResource(R.string.sign_in_failed), color = journalColors().mute)
            }
        }
    }
}

@Composable
private fun CoverHero(onGoogle: () -> Unit) {
    Spacer(Modifier.height(CoverTopSpace))
    CoverLeaf()
    Spacer(Modifier.height(CoverLeafToTitle))
    HandText(text = stringResource(R.string.app_name), size = CoverTitleSize, color = journalColors().leaf)
    HandText(
        text = stringResource(R.string.cover_slogan),
        size = CoverSloganSize,
        color = journalColors().leaf,
    )
    Spacer(Modifier.height(CoverSloganToGoogle))
    CoverCircledButton(label = stringResource(R.string.sign_in_google), onClick = onGoogle)
    Spacer(Modifier.height(CoverGoogleToOr))
    CoverOrDivider()
    Spacer(Modifier.height(CoverOrToGroup))
}

@Composable
private fun CoverEmailGroup(
    form: CoverForm,
    actions: CoverActions,
) {
    val colors = journalColors()
    CoverHandDrawnBox(
        ink = CoverBoxInk(color = colors.leaf, seed = 21),
        modifier = Modifier.fillMaxWidth(),
    ) {
        Column {
            if (form.needsCode) {
                CoverField(
                    field =
                        CoverFieldInput(
                            value = form.code,
                            placeholder = stringResource(R.string.sign_in_code),
                            keyboard = KeyboardType.Number,
                            onValue = actions.onCode,
                        ),
                )
                Spacer(Modifier.height(CoverFieldToButton))
                CoverCircledButton(label = stringResource(R.string.sign_in_verify), onClick = actions.onVerify)
            } else {
                CoverField(
                    field =
                        CoverFieldInput(
                            value = form.email,
                            placeholder = stringResource(R.string.sign_in_email),
                            keyboard = KeyboardType.Email,
                            onValue = actions.onEmail,
                        ),
                )
                Spacer(Modifier.height(CoverFieldGap))
                CoverField(
                    field =
                        CoverFieldInput(
                            value = form.password,
                            placeholder = stringResource(R.string.sign_in_password),
                            keyboard = KeyboardType.Password,
                            onValue = actions.onPassword,
                        ),
                )
                Spacer(Modifier.height(CoverFieldToButton))
                CoverCircledButton(
                    label =
                        stringResource(
                            if (form.creatingAccount) R.string.create_account else R.string.sign_in,
                        ),
                    onClick = if (form.creatingAccount) actions.onCreateAccount else actions.onSignIn,
                )
            }
        }
    }
}

private data class CoverFieldInput(
    val value: String,
    val placeholder: String,
    val keyboard: KeyboardType,
    val onValue: (String) -> Unit,
)

@Composable
private fun CoverField(field: CoverFieldInput) {
    val colors = journalColors()
    val hidden = field.keyboard == KeyboardType.Password
    CoverHandDrawnBox(
        ink = CoverBoxInk(color = colors.ink, seed = field.placeholder.hashCode()),
        modifier = Modifier.fillMaxWidth().height(CoverFieldHeight),
    ) {
        BasicTextField(
            value = field.value,
            onValueChange = field.onValue,
            textStyle = TextStyle(fontFamily = Handwritten, fontSize = BodySize, color = colors.ink),
            cursorBrush = SolidColor(colors.ink),
            visualTransformation = if (hidden) PasswordVisualTransformation() else VisualTransformation.None,
            keyboardOptions = KeyboardOptions(keyboardType = field.keyboard),
            singleLine = true,
            modifier = Modifier.fillMaxWidth(),
            decorationBox = { inner ->
                if (field.value.isEmpty()) {
                    HandText(field.placeholder, color = colors.mute)
                }
                inner()
            },
        )
    }
}
