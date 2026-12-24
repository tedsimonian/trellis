package app.trellis.android.screens

import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import app.trellis.android.R
import app.trellis.android.journal.BodySize
import app.trellis.android.journal.CircledButton
import app.trellis.android.journal.CoverMarkSize
import app.trellis.android.journal.CoverTitleSize
import app.trellis.android.journal.HandText
import app.trellis.android.journal.Handwritten
import app.trellis.android.journal.JournalScaffold
import app.trellis.android.journal.journalColors

@Composable
fun CoverScreen(
    failed: Boolean,
    needsCode: Boolean,
    email: String,
    password: String,
    code: String,
    onGoogle: () -> Unit,
    onEmail: (String) -> Unit,
    onPassword: (String) -> Unit,
    onCode: (String) -> Unit,
    onSignIn: () -> Unit,
    onCreateAccount: () -> Unit,
    onVerify: () -> Unit,
) {
    JournalScaffold(scroll = false, foot = false) {
        Column(
            modifier = Modifier.fillMaxSize(),
            verticalArrangement = Arrangement.Center,
            horizontalAlignment = Alignment.Start,
        ) {
            Image(
                painter = painterResource(R.drawable.trellis_mark),
                contentDescription = stringResource(R.string.trellis_logo),
                modifier = Modifier.size(CoverMarkSize),
            )
            Spacer(Modifier.height(12.dp))
            HandText(text = stringResource(R.string.app_name), size = CoverTitleSize, color = journalColors().ink)
            Spacer(Modifier.height(8.dp))
            HandText(text = stringResource(R.string.cover_slogan), size = BodySize, color = journalColors().ink)
            Spacer(Modifier.height(28.dp))
            CircledButton(label = stringResource(R.string.sign_in_google), onClick = onGoogle)
            Spacer(Modifier.height(22.dp))
            if (needsCode) {
                CoverField(
                    value = code,
                    placeholder = stringResource(R.string.sign_in_code),
                    keyboard = KeyboardType.Number,
                    onValue = onCode,
                )
                Spacer(Modifier.height(22.dp))
                CircledButton(label = stringResource(R.string.sign_in_verify), onClick = onVerify)
            } else {
                CoverEmailFields(
                    email = email,
                    password = password,
                    onEmail = onEmail,
                    onPassword = onPassword,
                    onSignIn = onSignIn,
                    onCreateAccount = onCreateAccount,
                )
            }
            if (failed) {
                Spacer(Modifier.height(16.dp))
                HandText(text = stringResource(R.string.sign_in_failed), color = journalColors().mute)
            }
        }
    }
}

@Composable
private fun CoverEmailFields(
    email: String,
    password: String,
    onEmail: (String) -> Unit,
    onPassword: (String) -> Unit,
    onSignIn: () -> Unit,
    onCreateAccount: () -> Unit,
) {
    CoverField(
        value = email,
        placeholder = stringResource(R.string.sign_in_email),
        keyboard = KeyboardType.Email,
        onValue = onEmail,
    )
    Spacer(Modifier.height(16.dp))
    CoverField(
        value = password,
        placeholder = stringResource(R.string.sign_in_password),
        keyboard = KeyboardType.Password,
        onValue = onPassword,
    )
    Spacer(Modifier.height(22.dp))
    CircledButton(label = stringResource(R.string.sign_in), onClick = onSignIn)
    Spacer(Modifier.height(12.dp))
    CircledButton(label = stringResource(R.string.create_account), onClick = onCreateAccount)
}

@Composable
private fun CoverField(
    value: String,
    placeholder: String,
    keyboard: KeyboardType,
    onValue: (String) -> Unit,
) {
    val colors = journalColors()
    val hidden = keyboard == KeyboardType.Password
    BasicTextField(
        value = value,
        onValueChange = onValue,
        textStyle = TextStyle(fontFamily = Handwritten, fontSize = BodySize, color = colors.ink),
        cursorBrush = SolidColor(colors.ink),
        visualTransformation = if (hidden) PasswordVisualTransformation() else VisualTransformation.None,
        keyboardOptions = KeyboardOptions(keyboardType = keyboard),
        modifier = Modifier.fillMaxWidth(),
        decorationBox = { inner ->
            if (value.isEmpty()) {
                HandText(placeholder, color = colors.mute)
            }
            inner()
        },
    )
}
