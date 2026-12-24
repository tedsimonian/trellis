package app.trellis

enum class JournalTheme {
    CleanWhite,
    Grove,
    RainSlate,
    Dusk,
    Clay,
}

enum class TemperatureUnit {
    Celsius,
    Fahrenheit,
}

enum class LengthUnit {
    Centimetres,
    Inches,
}

data class JournalUnits(
    val temperature: TemperatureUnit,
    val length: LengthUnit,
)

data class JournalSettings(
    val theme: JournalTheme,
    val units: JournalUnits,
    val notificationsOn: Boolean,
)

const val THEME_CLEAN_WHITE = "Clean white"

const val THEME_GROVE = "Grove"

const val THEME_RAIN_SLATE = "Rain slate"

const val THEME_DUSK = "Dusk"

const val THEME_CLAY = "Clay"

/**
 * Names the theme a gardener sees. The stored id stays the enum; this is the journal wording.
 */
fun journalThemeName(theme: JournalTheme): String =
    when (theme) {
        JournalTheme.CleanWhite -> THEME_CLEAN_WHITE
        JournalTheme.Grove -> THEME_GROVE
        JournalTheme.RainSlate -> THEME_RAIN_SLATE
        JournalTheme.Dusk -> THEME_DUSK
        JournalTheme.Clay -> THEME_CLAY
    }
