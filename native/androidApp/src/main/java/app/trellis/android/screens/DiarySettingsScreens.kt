package app.trellis.android.screens

import android.Manifest
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import app.trellis.JournalTheme
import app.trellis.LengthUnit
import app.trellis.SITE_PAGE_HELP
import app.trellis.SITE_PAGE_LICENCES
import app.trellis.SITE_PAGE_PRIVACY
import app.trellis.TemperatureUnit
import app.trellis.android.R
import app.trellis.android.cancelPendingTaskNotice
import app.trellis.android.garden.CachedDiaryDay
import app.trellis.android.garden.PhoneBook
import app.trellis.android.journal.CircledButton
import app.trellis.android.journal.FootSize
import app.trellis.android.journal.HandText
import app.trellis.android.journal.JournalScaffold
import app.trellis.android.journal.TitleSize
import app.trellis.android.journal.UnderlinedLink
import app.trellis.android.journal.journalColors
import app.trellis.android.noticePermissionNeeded
import app.trellis.android.openSitePage
import app.trellis.android.schedulePendingTaskNotice

@Composable
fun DiaryScreen(
    pages: List<CachedDiaryDay>,
    onOpen: (String) -> Unit,
    onToday: () -> Unit,
) {
    JournalScaffold {
        SetupHead(stringResource(R.string.this_book))
        HandText(stringResource(R.string.diary), size = TitleSize)
        Spacer(Modifier.height(12.dp))
        if (pages.isEmpty()) {
            HandText(stringResource(R.string.no_pages_yet), color = journalColors().mute)
        } else {
            pages.sortedByDescending { it.day }.forEach { page ->
                ColumnPage(page, onOpen)
            }
        }
        Spacer(Modifier.height(16.dp))
        CircledButton(stringResource(R.string.back), onClick = onToday)
    }
}

@Composable
private fun ColumnPage(
    page: CachedDiaryDay,
    onOpen: (String) -> Unit,
) {
    val line = page.written.firstOrNull() ?: stringResource(R.string.written_tasks_done)
    HandText(
        text = formatJournalDate(page.day),
        modifier = Modifier.clickable { onOpen(page.day) }.padding(vertical = 4.dp),
    )
    HandText(line, color = journalColors().mute)
    Spacer(Modifier.height(10.dp))
}

@Composable
fun SettingsScreen(
    appVersion: String,
    onThemes: () -> Unit,
    onUnits: () -> Unit,
    onNotifications: () -> Unit,
    onSharing: () -> Unit,
    onGarden: () -> Unit,
    onDeleteAccount: () -> Unit,
    onSignOut: () -> Unit,
    onBack: () -> Unit,
) {
    JournalScaffold {
        SetupHead(stringResource(R.string.this_book))
        HandText(stringResource(R.string.settings), size = TitleSize)
        Spacer(Modifier.height(14.dp))
        UnderlinedLink(stringResource(R.string.journal_themes), onClick = onThemes)
        Spacer(Modifier.height(12.dp))
        UnderlinedLink(stringResource(R.string.units), onClick = onUnits)
        Spacer(Modifier.height(12.dp))
        UnderlinedLink(stringResource(R.string.notifications), onClick = onNotifications)
        Spacer(Modifier.height(12.dp))
        UnderlinedLink(stringResource(R.string.usage_and_crashes), onClick = onSharing)
        Spacer(Modifier.height(12.dp))
        UnderlinedLink(stringResource(R.string.this_garden), onClick = onGarden)
        Spacer(Modifier.height(12.dp))
        UnderlinedLink(stringResource(R.string.delete_account), onClick = onDeleteAccount)
        Spacer(Modifier.height(12.dp))
        UnderlinedLink(stringResource(R.string.sign_out), onClick = onSignOut)
        Spacer(Modifier.height(12.dp))
        SitePageLinks()
        Spacer(Modifier.height(28.dp))
        HandText(
            stringResource(R.string.version_line, appVersion),
            size = FootSize,
            color = journalColors().mute,
        )
        Spacer(Modifier.height(24.dp))
        CircledButton(stringResource(R.string.back), onClick = onBack)
    }
}

@Composable
fun ThemesScreen(
    chosen: JournalTheme,
    onChoose: (JournalTheme) -> Unit,
    onBack: () -> Unit,
) {
    JournalScaffold {
        SetupHead(stringResource(R.string.journal_kicker))
        HandText(stringResource(R.string.paper_for_the_book), size = TitleSize)
        Spacer(Modifier.height(12.dp))
        ThemeRow(stringResource(R.string.theme_clean_white), Color(0xFFF4F1EA), chosen == JournalTheme.CleanWhite) {
            onChoose(JournalTheme.CleanWhite)
        }
        ThemeRow(stringResource(R.string.theme_grove), Color(0xFFC4A574), chosen == JournalTheme.Grove) {
            onChoose(JournalTheme.Grove)
        }
        ThemeRow(stringResource(R.string.theme_rain_slate), Color(0xFF7E8B96), chosen == JournalTheme.RainSlate) {
            onChoose(JournalTheme.RainSlate)
        }
        ThemeRow(stringResource(R.string.theme_dusk), Color(0xFF2C3A5A), chosen == JournalTheme.Dusk) {
            onChoose(JournalTheme.Dusk)
        }
        ThemeRow(stringResource(R.string.theme_clay), Color(0xFFC4846A), chosen == JournalTheme.Clay) {
            onChoose(JournalTheme.Clay)
        }
        Spacer(Modifier.height(16.dp))
        CircledButton(stringResource(R.string.back), onClick = onBack)
    }
}

@Composable
private fun ThemeRow(
    label: String,
    swatch: Color,
    selected: Boolean,
    onClick: () -> Unit,
) {
    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp),
        modifier = Modifier.padding(vertical = 6.dp).clickable(onClick = onClick),
    ) {
        Box(modifier = Modifier.size(16.dp).clip(CircleShape).background(swatch))
        if (selected) {
            CircledButton(label, selected = true, onClick = onClick)
        } else {
            HandText(label)
        }
    }
}

@Composable
fun UnitsScreen(
    book: PhoneBook,
    onTemperature: (TemperatureUnit) -> Unit,
    onLength: (LengthUnit) -> Unit,
    onBack: () -> Unit,
) {
    JournalScaffold {
        SetupHead(stringResource(R.string.units_kicker))
        HandText(stringResource(R.string.how_to_write_amounts), size = TitleSize)
        Spacer(Modifier.height(12.dp))
        HandText(stringResource(R.string.temperature), color = journalColors().mute)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            CircledButton(stringResource(R.string.celsius), selected = book.settings.units.temperature == TemperatureUnit.Celsius) {
                onTemperature(TemperatureUnit.Celsius)
            }
            CircledButton(stringResource(R.string.fahrenheit), selected = book.settings.units.temperature == TemperatureUnit.Fahrenheit) {
                onTemperature(TemperatureUnit.Fahrenheit)
            }
        }
        Spacer(Modifier.height(16.dp))
        HandText(stringResource(R.string.length), color = journalColors().mute)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            CircledButton(stringResource(R.string.centimetres), selected = book.settings.units.length == LengthUnit.Centimetres) {
                onLength(LengthUnit.Centimetres)
            }
            CircledButton(stringResource(R.string.inches), selected = book.settings.units.length == LengthUnit.Inches) {
                onLength(LengthUnit.Inches)
            }
        }
        Spacer(Modifier.height(16.dp))
        CircledButton(stringResource(R.string.back), onClick = onBack)
    }
}

@Composable
private fun SitePageLinks() {
    val context = LocalContext.current
    UnderlinedLink(stringResource(R.string.privacy_policy)) {
        openSitePage(context, SITE_PAGE_PRIVACY)
    }
    Spacer(Modifier.height(12.dp))
    UnderlinedLink(stringResource(R.string.help_and_feedback)) {
        openSitePage(context, SITE_PAGE_HELP)
    }
    Spacer(Modifier.height(12.dp))
    UnderlinedLink(stringResource(R.string.open_source_licences)) {
        openSitePage(context, SITE_PAGE_LICENCES)
    }
}

@Composable
fun NotificationsScreen(
    on: Boolean,
    pendingHeadline: String?,
    onChange: (Boolean) -> Unit,
    onBack: () -> Unit,
) {
    val context = LocalContext.current
    val permission =
        rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
            onChange(granted)
            if (granted) {
                schedulePendingTaskNotice(context, pendingHeadline)
            } else {
                cancelPendingTaskNotice(context)
            }
        }
    LaunchedEffect(on, pendingHeadline) {
        if (!on) {
            cancelPendingTaskNotice(context)
            return@LaunchedEffect
        }
        if (noticePermissionNeeded(context)) {
            permission.launch(Manifest.permission.POST_NOTIFICATIONS)
        } else {
            schedulePendingTaskNotice(context, pendingHeadline)
        }
    }
    JournalScaffold {
        SetupHead(stringResource(R.string.notifications_kicker))
        HandText(stringResource(R.string.a_tap_when_needed), size = TitleSize)
        HandText(stringResource(R.string.notifications_hint), color = journalColors().mute)
        Spacer(Modifier.height(12.dp))
        OnOffChoices(
            on = on,
            onTurnOn = {
                if (noticePermissionNeeded(context)) {
                    permission.launch(Manifest.permission.POST_NOTIFICATIONS)
                } else {
                    onChange(true)
                    schedulePendingTaskNotice(context, pendingHeadline)
                }
            },
            onTurnOff = {
                onChange(false)
                cancelPendingTaskNotice(context)
            },
        )
        Spacer(Modifier.height(16.dp))
        CircledButton(stringResource(R.string.back), onClick = onBack)
    }
}

@Composable
fun SharingScreen(
    on: Boolean,
    onChange: (Boolean) -> Unit,
    onBack: () -> Unit,
) {
    JournalScaffold {
        SetupHead(stringResource(R.string.usage_and_crashes))
        HandText(stringResource(R.string.what_this_phone_shares), size = TitleSize)
        HandText(stringResource(R.string.sharing_hint), color = journalColors().mute)
        Spacer(Modifier.height(12.dp))
        OnOffChoices(on = on, onTurnOn = { onChange(true) }, onTurnOff = { onChange(false) })
        Spacer(Modifier.height(16.dp))
        CircledButton(stringResource(R.string.back), onClick = onBack)
    }
}

@Composable
private fun OnOffChoices(
    on: Boolean,
    onTurnOn: () -> Unit,
    onTurnOff: () -> Unit,
) {
    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        CircledButton(stringResource(R.string.on), selected = on, onClick = onTurnOn)
        CircledButton(stringResource(R.string.off), selected = !on, onClick = onTurnOff)
    }
}
