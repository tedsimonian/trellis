package app.trellis.android.screens

import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.height
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import app.trellis.AccountCheck
import app.trellis.GardenConflict
import app.trellis.android.R
import app.trellis.android.journal.CircledButton
import app.trellis.android.journal.HandText
import app.trellis.android.journal.JournalScaffold
import app.trellis.android.journal.TitleSize
import app.trellis.android.journal.UnderlinedLink
import app.trellis.android.journal.journalColors

private enum class GardenChoice {
    Account,
    Phone,
}

/**
 * Stands in front of the book until it is known which garden belongs in it.
 */
@Composable
fun AccountCheckScreen(
    check: AccountCheck,
    conflict: GardenConflict?,
    onTryAgain: () -> Unit,
    onKeepAccount: () -> Unit,
    onKeepPhone: () -> Unit,
    onSignOut: () -> Unit,
) {
    when {
        check == AccountCheck.Unreachable -> OutOfReachPage(onTryAgain, onSignOut)
        check == AccountCheck.TwoGardens && conflict != null -> TwoGardensPage(conflict, onKeepAccount, onKeepPhone)
        else -> ShortWaitScreen()
    }
}

@Composable
private fun OutOfReachPage(
    onTryAgain: () -> Unit,
    onSignOut: () -> Unit,
) {
    JournalScaffold {
        HandText(stringResource(R.string.account_out_of_reach), size = TitleSize)
        Spacer(Modifier.height(12.dp))
        HandText(stringResource(R.string.account_out_of_reach_hint), color = journalColors().mute)
        Spacer(Modifier.height(18.dp))
        CircledButton(stringResource(R.string.try_again), onClick = onTryAgain)
        Spacer(Modifier.height(24.dp))
        UnderlinedLink(stringResource(R.string.sign_out), onClick = onSignOut)
    }
}

@Composable
private fun TwoGardensPage(
    conflict: GardenConflict,
    onKeepAccount: () -> Unit,
    onKeepPhone: () -> Unit,
) {
    var asked by remember { mutableStateOf<GardenChoice?>(null) }
    JournalScaffold {
        HandText(stringResource(R.string.two_gardens), size = TitleSize)
        Spacer(Modifier.height(12.dp))
        HandText(stringResource(R.string.two_gardens_hint), color = journalColors().mute)
        Spacer(Modifier.height(18.dp))
        HandText(stringResource(R.string.garden_on_account, plantLine(conflict.accountPlants)))
        CircledButton(stringResource(R.string.keep_account_garden)) { asked = GardenChoice.Account }
        Spacer(Modifier.height(18.dp))
        HandText(stringResource(R.string.garden_on_phone, plantLine(conflict.phonePlants)))
        CircledButton(stringResource(R.string.keep_phone_garden)) { asked = GardenChoice.Phone }
        asked?.let { choice ->
            Spacer(Modifier.height(18.dp))
            KeepGardenAsk(
                choice = choice,
                onBack = { asked = null },
                onKeep = if (choice == GardenChoice.Account) onKeepAccount else onKeepPhone,
            )
        }
    }
}

@Composable
private fun plantLine(names: List<String>): String = names.joinToString().ifEmpty { stringResource(R.string.no_plants_yet) }

@Composable
private fun KeepGardenAsk(
    choice: GardenChoice,
    onBack: () -> Unit,
    onKeep: () -> Unit,
) {
    val keepsAccount = choice == GardenChoice.Account
    ConfirmAsk(
        ask = stringResource(if (keepsAccount) R.string.delete_phone_garden_ask else R.string.delete_account_garden_ask),
        keep = stringResource(R.string.go_back),
        act = stringResource(if (keepsAccount) R.string.keep_account_garden else R.string.keep_phone_garden),
        onKeep = onBack,
        onAct = onKeep,
    )
}
