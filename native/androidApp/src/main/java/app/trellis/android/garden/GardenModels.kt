package app.trellis.android.garden

data class Place(
    val name: String,
    val region: String,
    val latitude: Double? = null,
    val longitude: Double? = null,
    val timezone: String? = null,
    val country: String? = null,
) {
    fun line(): String = if (region.isEmpty()) name else "$name, $region"
}

enum class SpaceKind {
    Outdoors,
    Indoors,
    Greenhouse,
}

enum class OutdoorPlace {
    Backyard,
    FrontYard,
    Porch,
    Balcony,
    Rooftop,
    AnotherOpenPlace,
}

enum class GreenhousePlace {
    GlassHouse,
    LeanTo,
    Polytunnel,
}

enum class ContainerShape {
    Round,
    Long,
    Square,
}

enum class ContainerMaterial {
    Plastic,
    Clay,
    Terracotta,
    Cement,
}

enum class ContainerPlace {
    RaisedBed,
    PalletBed,
    InTheGround,
}

data class ContainerDraft(
    val name: String = "",
    val shape: ContainerShape? = null,
    val material: ContainerMaterial? = null,
    val place: ContainerPlace? = null,
    val width: Int? = null,
    val height: Int? = null,
    val measurementsOpen: Boolean = false,
)

data class GardenSpace(
    val kind: SpaceKind,
    val outdoorPlace: OutdoorPlace? = null,
    val greenhousePlace: GreenhousePlace? = null,
    val plants: List<String> = emptyList(),
    val container: ContainerDraft = ContainerDraft(),
)

enum class TimePeriod {
    MinutesADay,
    HoursADay,
    MinutesAWeek,
    OnceAWeek,
}

enum class JournalThemeId {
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

enum class SignInProvider {
    Apple,
    Google,
}

enum class WeatherKind {
    Sunny,
    Overcast,
    Rainy,
    Foggy,
    Clear,
}

data class WeatherReading(
    val word: String,
    val celsius: Int,
    val kind: WeatherKind,
)

enum class TaskMark {
    Open,
    Done,
    NotDone,
}

data class JournalTask(
    val id: String,
    val instruction: String,
    val detail: String,
    val actionLink: String,
    val mark: TaskMark = TaskMark.Open,
    val notDoneReason: String? = null,
    val note: String = "",
)

data class DiaryPage(
    val dateIso: String,
    val weather: WeatherReading,
    val tasks: List<JournalTask>,
    val photoUris: List<String> = emptyList(),
)

data class TapedPhoto(
    val uri: String,
    val tiltDegrees: Float,
)

data class GardenBook(
    val signedIn: Boolean = false,
    val provider: SignInProvider? = null,
    val setupComplete: Boolean = false,
    val place: Place? = null,
    val spaces: List<GardenSpace> = emptyList(),
    val timeAmount: Int = 15,
    val timePeriod: TimePeriod = TimePeriod.MinutesADay,
    val theme: JournalThemeId = JournalThemeId.Grove,
    val temperatureUnit: TemperatureUnit = TemperatureUnit.Celsius,
    val lengthUnit: LengthUnit = LengthUnit.Centimetres,
    val notificationsOn: Boolean = true,
    val todayIso: String = "",
    val weather: WeatherReading = WeatherReading("Sunny", 16, WeatherKind.Sunny),
    val tasks: List<JournalTask> = emptyList(),
    val diary: List<DiaryPage> = emptyList(),
    val photos: List<TapedPhoto> = emptyList(),
    val setupRoute: String? = null,
    val locationDenied: Boolean = false,
    val reachedSpaces: Boolean = false,
    val reachedTime: Boolean = false,
    val pendingSync: Boolean = false,
)
