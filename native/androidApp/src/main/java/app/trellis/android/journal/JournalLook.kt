package app.trellis.android.journal

import androidx.compose.runtime.Composable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.unit.sp
import app.trellis.android.R
import app.trellis.android.garden.JournalThemeId
import app.trellis.android.garden.WeatherKind

val Handwritten = FontFamily(Font(R.font.caveat))

data class JournalColors(
    val field: Color,
    val paper: Color,
    val ink: Color,
    val mute: Color,
    val rule: Color,
    val leaf: Color,
    val sticky: Color,
    val tape: Color,
)

val LocalJournalColors = staticCompositionLocalOf { groveColors(WeatherKind.Sunny) }

fun colorsFor(
    theme: JournalThemeId,
    weather: WeatherKind,
): JournalColors =
    when (theme) {
        JournalThemeId.CleanWhite -> cleanWhiteColors(weather)
        JournalThemeId.Grove -> groveColors(weather)
        JournalThemeId.RainSlate -> rainSlateColors(weather)
        JournalThemeId.Dusk -> duskColors(weather)
        JournalThemeId.Clay -> clayColors(weather)
    }

private fun groveColors(weather: WeatherKind): JournalColors =
    JournalColors(
        field = weatherField(weather, Color(0xFFE2B15A), Color(0xFFC9A15A)),
        paper = Color(0xFFF6F0E4),
        ink = Color(0xFF2B2A24),
        mute = Color(0xFF5C584C),
        rule = Color(0xFFD9D0BE),
        leaf = Color(0xFF3F6B32),
        sticky = Color(0xFFF3E27A),
        tape = Color(0x66E8D7A2),
    )

private fun cleanWhiteColors(weather: WeatherKind): JournalColors =
    JournalColors(
        field = weatherField(weather, Color(0xFFD5D8DC), Color(0xFFB7BDC4)),
        paper = Color(0xFFFFFDF9),
        ink = Color(0xFF1C1C1C),
        mute = Color(0xFF5A5A5A),
        rule = Color(0xFFE4E0D8),
        leaf = Color(0xFF2F5D32),
        sticky = Color(0xFFF6E58D),
        tape = Color(0x66E6D3A3),
    )

private fun rainSlateColors(weather: WeatherKind): JournalColors =
    JournalColors(
        field = weatherField(weather, Color(0xFF8A97A3), Color(0xFF6E7C88)),
        paper = Color(0xFFF3F1EC),
        ink = Color(0xFF243038),
        mute = Color(0xFF4E5B64),
        rule = Color(0xFFD3D0C8),
        leaf = Color(0xFF355E4A),
        sticky = Color(0xFFF0DE7A),
        tape = Color(0x66D9C89A),
    )

private fun duskColors(weather: WeatherKind): JournalColors =
    JournalColors(
        field = weatherField(weather, Color(0xFF2C3A5A), Color(0xFF1E2944)),
        paper = Color(0xFFF7F1E6),
        ink = Color(0xFF1E2430),
        mute = Color(0xFF4A5160),
        rule = Color(0xFFDDD4C4),
        leaf = Color(0xFF3A5A40),
        sticky = Color(0xFFF2E08A),
        tape = Color(0x66E0CFA0),
    )

private fun clayColors(weather: WeatherKind): JournalColors =
    JournalColors(
        field = weatherField(weather, Color(0xFFC9B7A4), Color(0xFFB39A84)),
        paper = Color(0xFFF8F1E6),
        ink = Color(0xFF3A2C24),
        mute = Color(0xFF6A5648),
        rule = Color(0xFFE0D3C3),
        leaf = Color(0xFF4A6740),
        sticky = Color(0xFFF3E08A),
        tape = Color(0x66E4D0A4),
    )

private fun weatherField(
    weather: WeatherKind,
    sunny: Color,
    other: Color,
): Color =
    when (weather) {
        WeatherKind.Sunny, WeatherKind.Clear -> sunny
        WeatherKind.Rainy -> other.copy(alpha = 0.95f)
        WeatherKind.Foggy -> Color(0xFFC5C2BA)
        WeatherKind.Overcast -> other
    }

val TitleSize = 32.sp
val BodySize = 22.sp
val SmallSize = 18.sp
val FootSize = 14.sp

@Composable
fun journalColors(): JournalColors = LocalJournalColors.current
