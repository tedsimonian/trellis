package app.trellis.android.screens

import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import app.trellis.android.R
import app.trellis.android.journal.CircledButton
import app.trellis.android.journal.HandText
import app.trellis.android.journal.JournalScaffold
import app.trellis.android.journal.TitleSize
import app.trellis.android.journal.journalColors

@Composable
fun CoverScreen(
    failed: Boolean,
    onApple: () -> Unit,
    onGoogle: () -> Unit,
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
                modifier = Modifier.size(56.dp),
            )
            Spacer(Modifier.height(12.dp))
            HandText(text = stringResource(R.string.app_name), size = TitleSize, color = journalColors().leaf)
            Spacer(Modifier.height(10.dp))
            HandText(text = stringResource(R.string.cover_slogan), color = journalColors().leaf)
            Spacer(Modifier.height(28.dp))
            CircledButton(label = stringResource(R.string.sign_in_apple), onClick = onApple)
            Spacer(Modifier.height(10.dp))
            CircledButton(label = stringResource(R.string.sign_in_google), onClick = onGoogle)
            if (failed) {
                Spacer(Modifier.height(16.dp))
                HandText(text = stringResource(R.string.sign_in_failed), color = journalColors().mute)
            }
        }
    }
}
