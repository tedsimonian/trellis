package app.trellis.android.garden

import app.trellis.DayWeather
import app.trellis.DraftContainer
import app.trellis.GardenLedger
import app.trellis.HeldPage
import app.trellis.JournalSettings
import app.trellis.JournalTheme
import app.trellis.JournalUnits
import app.trellis.LengthUnit
import app.trellis.OfflineMark
import app.trellis.SetupDraft
import app.trellis.TemperatureUnit

data class TapedPhoto(
    val uri: String,
    val tiltDegrees: Float,
    val taskId: String = "",
)

data class CachedDiaryDay(
    val day: String,
    val weather: DayWeather?,
    val written: List<String>,
    val answers: List<String>,
    val notes: List<String> = emptyList(),
)

data class PhoneBook(
    val setup: SetupDraft = SetupDraft(),
    val extraSetups: List<SetupDraft> = emptyList(),
    val settings: JournalSettings =
        JournalSettings(
            theme = JournalTheme.CleanWhite,
            units = JournalUnits(TemperatureUnit.Celsius, LengthUnit.Centimetres),
            notificationsOn = true,
        ),
    val gardenSaved: Boolean = false,
    val weatherDay: String = "",
    val weather: DayWeather? = null,
    val today: HeldPage = HeldPage(),
    val diary: List<CachedDiaryDay> = emptyList(),
    val photos: List<TapedPhoto> = emptyList(),
    val offlineMarks: List<OfflineMark> = emptyList(),
    val locationDenied: Boolean = false,
    val measurementsOpen: Boolean = false,
    val timeChoice: TimeChoice = TimeChoice.MinutesADay,
    val addingFromBook: Boolean = false,
    val askedMoreContainers: Boolean = false,
    val pendingContainer: DraftContainer? = null,
    val ledger: GardenLedger = GardenLedger(),
)

fun emptyContainer(): DraftContainer =
    DraftContainer(
        name = null,
        shape = null,
        material = null,
        place = null,
        width = null,
        widthUnit = null,
        height = null,
        heightUnit = null,
    )
