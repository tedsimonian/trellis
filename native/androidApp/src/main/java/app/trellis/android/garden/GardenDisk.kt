package app.trellis.android.garden

import android.content.Context
import android.content.SharedPreferences
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import org.json.JSONArray
import org.json.JSONObject

private const val BOOK_PREFS = "trellis.book"
private const val BOOK_KEY = "book"
private const val SESSION_PREFS = "trellis.session"
private const val SIGNED_IN_KEY = "signedIn"
private const val PROVIDER_KEY = "provider"

class GardenDisk(
    context: Context,
) {
    private val bookPrefs = context.getSharedPreferences(BOOK_PREFS, Context.MODE_PRIVATE)
    private val sessionPrefs = sessionStore(context)

    fun read(): GardenBook {
        val stored = bookPrefs.getString(BOOK_KEY, null)
        val book = if (stored == null) GardenBook() else bookFromJson(JSONObject(stored))
        val signedIn = sessionPrefs.getBoolean(SIGNED_IN_KEY, false)
        val providerName = sessionPrefs.getString(PROVIDER_KEY, null)
        val provider = providerName?.let { name -> SignInProvider.entries.find { it.name == name } }
        return book.copy(signedIn = signedIn, provider = provider)
    }

    fun write(book: GardenBook) {
        bookPrefs.edit().putString(BOOK_KEY, bookToJson(book).toString()).apply()
        sessionPrefs
            .edit()
            .putBoolean(SIGNED_IN_KEY, book.signedIn)
            .putString(PROVIDER_KEY, book.provider?.name)
            .apply()
    }
}

private fun sessionStore(context: Context): SharedPreferences =
    try {
        val master = MasterKey.Builder(context).setKeyScheme(MasterKey.KeyScheme.AES256_GCM).build()
        EncryptedSharedPreferences.create(
            context,
            SESSION_PREFS,
            master,
            EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
            EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM,
        )
    } catch (_: Exception) {
        context.getSharedPreferences(SESSION_PREFS, Context.MODE_PRIVATE)
    }

internal fun bookToJson(book: GardenBook): JSONObject =
    JSONObject()
        .put("setupComplete", book.setupComplete)
        .put("place", book.place?.let(::placeToJson))
        .put("spaces", JSONArray(book.spaces.map(::spaceToJson)))
        .put("timeAmount", book.timeAmount)
        .put("timePeriod", book.timePeriod.name)
        .put("theme", book.theme.name)
        .put("temperatureUnit", book.temperatureUnit.name)
        .put("lengthUnit", book.lengthUnit.name)
        .put("notificationsOn", book.notificationsOn)
        .put("todayIso", book.todayIso)
        .put("weather", weatherToJson(book.weather))
        .put("tasks", JSONArray(book.tasks.map(::taskToJson)))
        .put("diary", JSONArray(book.diary.map(::diaryToJson)))
        .put("photos", JSONArray(book.photos.map(::photoToJson)))
        .put("setupRoute", book.setupRoute)
        .put("locationDenied", book.locationDenied)
        .put("reachedSpaces", book.reachedSpaces)
        .put("reachedTime", book.reachedTime)
        .put("pendingSync", book.pendingSync)

internal fun bookFromJson(json: JSONObject): GardenBook =
    GardenBook(
        setupComplete = json.optBoolean("setupComplete"),
        place = json.optJSONObject("place")?.let(::placeFromJson),
        spaces = json.optJSONArray("spaces").objects(::spaceFromJson),
        timeAmount = json.optInt("timeAmount", 15),
        timePeriod = enumValue(json.optString("timePeriod"), TimePeriod.MinutesADay),
        theme = enumValue(json.optString("theme"), JournalThemeId.Grove),
        temperatureUnit = enumValue(json.optString("temperatureUnit"), TemperatureUnit.Celsius),
        lengthUnit = enumValue(json.optString("lengthUnit"), LengthUnit.Centimetres),
        notificationsOn = json.optBoolean("notificationsOn", true),
        todayIso = json.optString("todayIso"),
        weather = json.optJSONObject("weather")?.let(::weatherFromJson) ?: GardenBook().weather,
        tasks = json.optJSONArray("tasks").objects(::taskFromJson),
        diary = json.optJSONArray("diary").objects(::diaryFromJson),
        photos = json.optJSONArray("photos").objects(::photoFromJson),
        setupRoute = json.optString("setupRoute").ifEmpty { null },
        locationDenied = json.optBoolean("locationDenied"),
        reachedSpaces = json.optBoolean("reachedSpaces"),
        reachedTime = json.optBoolean("reachedTime"),
        pendingSync = json.optBoolean("pendingSync"),
    )

private fun placeToJson(place: Place): JSONObject =
    JSONObject()
        .put("name", place.name)
        .put("region", place.region)
        .put("latitude", place.latitude)
        .put("longitude", place.longitude)
        .put("timezone", place.timezone)
        .put("country", place.country)

private fun placeFromJson(json: JSONObject): Place =
    Place(
        name = json.optString("name"),
        region = json.optString("region"),
        latitude = json.optDoubleOrNull("latitude"),
        longitude = json.optDoubleOrNull("longitude"),
        timezone = json.optString("timezone").ifEmpty { null },
        country = json.optString("country").ifEmpty { null },
    )

private fun spaceToJson(space: GardenSpace): JSONObject =
    JSONObject()
        .put("kind", space.kind.name)
        .put("outdoorPlace", space.outdoorPlace?.name)
        .put("greenhousePlace", space.greenhousePlace?.name)
        .put("plants", JSONArray(space.plants))
        .put("container", containerToJson(space.container))

private fun spaceFromJson(json: JSONObject): GardenSpace =
    GardenSpace(
        kind = enumValue(json.optString("kind"), SpaceKind.Outdoors),
        outdoorPlace = json.optString("outdoorPlace").ifEmpty { null }?.let { enumValue(it, OutdoorPlace.Backyard) },
        greenhousePlace =
            json.optString("greenhousePlace").ifEmpty { null }?.let { enumValue(it, GreenhousePlace.GlassHouse) },
        plants = json.optJSONArray("plants").strings(),
        container = json.optJSONObject("container")?.let(::containerFromJson) ?: ContainerDraft(),
    )

private fun containerToJson(container: ContainerDraft): JSONObject =
    JSONObject()
        .put("name", container.name)
        .put("shape", container.shape?.name)
        .put("material", container.material?.name)
        .put("place", container.place?.name)
        .put("width", container.width)
        .put("height", container.height)
        .put("measurementsOpen", container.measurementsOpen)

private fun containerFromJson(json: JSONObject): ContainerDraft =
    ContainerDraft(
        name = json.optString("name"),
        shape = json.optString("shape").ifEmpty { null }?.let { enumValue(it, ContainerShape.Round) },
        material = json.optString("material").ifEmpty { null }?.let { enumValue(it, ContainerMaterial.Terracotta) },
        place = json.optString("place").ifEmpty { null }?.let { enumValue(it, ContainerPlace.RaisedBed) },
        width = json.optIntOrNull("width"),
        height = json.optIntOrNull("height"),
        measurementsOpen = json.optBoolean("measurementsOpen"),
    )

private fun weatherToJson(weather: WeatherReading): JSONObject =
    JSONObject()
        .put("word", weather.word)
        .put("celsius", weather.celsius)
        .put("kind", weather.kind.name)

private fun weatherFromJson(json: JSONObject): WeatherReading =
    WeatherReading(
        word = json.optString("word", "Sunny"),
        celsius = json.optInt("celsius", 16),
        kind = enumValue(json.optString("kind"), WeatherKind.Sunny),
    )

private fun taskToJson(task: JournalTask): JSONObject =
    JSONObject()
        .put("id", task.id)
        .put("instruction", task.instruction)
        .put("detail", task.detail)
        .put("actionLink", task.actionLink)
        .put("mark", task.mark.name)
        .put("notDoneReason", task.notDoneReason)
        .put("note", task.note)

private fun taskFromJson(json: JSONObject): JournalTask =
    JournalTask(
        id = json.optString("id"),
        instruction = json.optString("instruction"),
        detail = json.optString("detail"),
        actionLink = json.optString("actionLink"),
        mark = enumValue(json.optString("mark"), TaskMark.Open),
        notDoneReason = json.optString("notDoneReason").ifEmpty { null },
        note = json.optString("note"),
    )

private fun diaryToJson(page: DiaryPage): JSONObject =
    JSONObject()
        .put("dateIso", page.dateIso)
        .put("weather", weatherToJson(page.weather))
        .put("tasks", JSONArray(page.tasks.map(::taskToJson)))
        .put("photoUris", JSONArray(page.photoUris))

private fun diaryFromJson(json: JSONObject): DiaryPage =
    DiaryPage(
        dateIso = json.optString("dateIso"),
        weather = json.optJSONObject("weather")?.let(::weatherFromJson) ?: GardenBook().weather,
        tasks = json.optJSONArray("tasks").objects(::taskFromJson),
        photoUris = json.optJSONArray("photoUris").strings(),
    )

private fun photoToJson(photo: TapedPhoto): JSONObject =
    JSONObject()
        .put("uri", photo.uri)
        .put("tiltDegrees", photo.tiltDegrees.toDouble())

private fun photoFromJson(json: JSONObject): TapedPhoto =
    TapedPhoto(
        uri = json.optString("uri"),
        tiltDegrees = json.optDouble("tiltDegrees").toFloat(),
    )

private inline fun <reified T : Enum<T>> enumValue(
    raw: String,
    fallback: T,
): T = enumValues<T>().find { it.name == raw } ?: fallback

private fun JSONObject.optDoubleOrNull(key: String): Double? =
    if (!has(key) || isNull(key)) null else optDouble(key)

private fun JSONObject.optIntOrNull(key: String): Int? =
    if (!has(key) || isNull(key)) null else optInt(key)

private fun JSONArray?.strings(): List<String> {
    if (this == null) return emptyList()
    return (0 until length()).map { index -> optString(index) }.filter { it.isNotEmpty() }
}

private fun <T> JSONArray?.objects(read: (JSONObject) -> T): List<T> {
    if (this == null) return emptyList()
    return (0 until length()).mapNotNull { index -> optJSONObject(index)?.let(read) }
}
