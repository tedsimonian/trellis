package app.trellis.android.garden

import app.trellis.DayWeather
import app.trellis.DraftContainer
import app.trellis.GardenLedger
import app.trellis.HeldPhotos
import app.trellis.JournalPhoto
import app.trellis.JournalSettings
import app.trellis.JournalTask
import app.trellis.JournalTheme
import app.trellis.JournalUnits
import app.trellis.LengthUnit
import app.trellis.OfflineMark
import app.trellis.SetupDraft
import app.trellis.TemperatureUnit
import app.trellis.photoOnlyDays

data class DiaryEntry(
    val taskId: String?,
    val wording: String,
    val outcome: String,
    val reason: String?,
    val note: String?,
)

data class CachedDiaryDay(
    val day: String,
    val weather: DayWeather?,
    val entries: List<DiaryEntry>,
) {
    val written: List<String> get() = entries.map { it.wording }
    val answers: List<String> get() = entries.map(::answerLine)
}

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
    val todayIso: String = "",
    val weather: DayWeather? = null,
    val pending: List<JournalTask> = emptyList(),
    val diary: List<CachedDiaryDay> = emptyList(),
    val photos: List<JournalPhoto> = emptyList(),
    val offlineMarks: List<OfflineMark> = emptyList(),
    val locationDenied: Boolean = false,
    val measurementsOpen: Boolean = false,
    val timeChoice: TimeChoice = TimeChoice.MinutesADay,
    val addingFromBook: Boolean = false,
    val askedMoreContainers: Boolean = false,
    val pendingContainer: DraftContainer? = null,
    val ledger: GardenLedger = GardenLedger(),
)

fun PhoneBook.heldPhotos(): HeldPhotos = HeldPhotos(ledger, photos)

/**
 * Every page the diary can open: the written ones, and earlier days that hold only a photo.
 */
fun PhoneBook.diaryPages(today: String): List<CachedDiaryDay> {
    val photoPages =
        photoOnlyDays(photos, diary.map { it.day }, today).map { day ->
            CachedDiaryDay(day = day, weather = null, entries = emptyList())
        }
    return (diary + photoPages).sortedByDescending { it.day }
}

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
