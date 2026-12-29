package app.trellis.android.garden

import android.content.Context
import app.trellis.DayWeather
import app.trellis.DraftContainer
import app.trellis.DraftPlant
import app.trellis.GardenPlace
import app.trellis.JournalPhoto
import app.trellis.JournalSettings
import app.trellis.JournalTask
import app.trellis.JournalTheme
import app.trellis.JournalUnits
import app.trellis.LOCATION_SOURCE_MANUAL
import app.trellis.LengthUnit
import app.trellis.OfflineMark
import app.trellis.SetupDraft
import app.trellis.TASK_STATUS_RELEASED
import app.trellis.TemperatureUnit
import app.trellis.gardenLedgerFrom
import app.trellis.gardenLedgerText
import app.trellis.photoStateNamed
import org.json.JSONArray
import org.json.JSONObject

private const val BOOK_PREFS = "trellis.book"
private const val BOOK_KEY = "book"
private const val SET_ASIDE_KEY_PREFIX = "book."
private const val UNOWNED_BOOK_KEY = "book-with-no-account"

class GardenDisk(
    context: Context,
) {
    private val prefs = context.getSharedPreferences(BOOK_PREFS, Context.MODE_PRIVATE)

    fun read(): PhoneBook {
        val stored = prefs.getString(BOOK_KEY, null) ?: return PhoneBook()
        return bookFromJson(JSONObject(stored))
    }

    fun write(book: PhoneBook) {
        prefs.edit().putString(BOOK_KEY, bookToJson(book).toString()).apply()
    }

    /**
     * Puts one person's book away while another person uses this phone.
     */
    fun setAside(
        ownerId: String,
        book: PhoneBook,
    ) {
        prefs.edit().putString(SET_ASIDE_KEY_PREFIX + ownerId, bookToJson(book).toString()).apply()
    }

    /**
     * Puts away a book from an earlier build that no account can be shown to own. It stays on this
     * phone and is never sent.
     */
    fun setAsideUnowned(book: PhoneBook) {
        prefs.edit().putString(UNOWNED_BOOK_KEY, bookToJson(book).toString()).apply()
    }

    /**
     * Takes back the book put away for this person. Answers null when there is none.
     */
    fun takeBack(ownerId: String): PhoneBook? {
        val key = SET_ASIDE_KEY_PREFIX + ownerId
        val stored = prefs.getString(key, null) ?: return null
        prefs.edit().remove(key).apply()
        return bookFromJson(JSONObject(stored))
    }

    /**
     * Names every photo on this phone, with those in a book put away for someone else.
     */
    fun everyPhotoId(): List<String> =
        prefs.all.values
            .filterIsInstance<String>()
            .let(::photoIdsIn)
}

internal fun photoIdsIn(storedBooks: List<String>): List<String> = storedBooks.flatMap { bookFromJson(JSONObject(it)).photos }.map { it.id }

internal fun bookToJson(book: PhoneBook): JSONObject =
    JSONObject()
        .put("setup", setupToJson(book.setup))
        .put("extraSetups", JSONArray(book.extraSetups.map(::setupToJson)))
        .put("theme", book.settings.theme.name)
        .put("temperature", book.settings.units.temperature.name)
        .put("length", book.settings.units.length.name)
        .put("notificationsOn", book.settings.notificationsOn)
        .put("gardenSaved", book.gardenSaved)
        .put("todayIso", book.todayIso)
        .put("weather", book.weather?.let(::weatherToJson))
        .put("pending", JSONArray(book.pending.map(::taskToJson)))
        .put("diary", JSONArray(book.diary.map(::diaryToJson)))
        .put("photos", JSONArray(book.photos.map(::photoToJson)))
        .put("offlineMarks", JSONArray(book.offlineMarks.map(::markToJson)))
        .put("locationDenied", book.locationDenied)
        .put("measurementsOpen", book.measurementsOpen)
        .put("timeChoice", book.timeChoice.name)
        .put("addingFromBook", book.addingFromBook)
        .put("askedMoreContainers", book.askedMoreContainers)
        .put("pendingContainer", book.pendingContainer?.let(::containerToJson))
        .put("ledger", gardenLedgerText(book.ledger))

internal fun bookFromJson(json: JSONObject): PhoneBook =
    PhoneBook(
        setup = json.optJSONObject("setup")?.let(::setupFromJson) ?: SetupDraft(),
        extraSetups = json.optJSONArray("extraSetups").objects(::setupFromJson),
        settings =
            JournalSettings(
                theme = enumValue(json.optString("theme"), JournalTheme.CleanWhite),
                units =
                    JournalUnits(
                        enumValue(json.optString("temperature"), TemperatureUnit.Celsius),
                        enumValue(json.optString("length"), LengthUnit.Centimetres),
                    ),
                notificationsOn = json.optBoolean("notificationsOn", true),
            ),
        gardenSaved = json.optBoolean("gardenSaved"),
        todayIso = json.optString("todayIso"),
        weather = json.optJSONObject("weather")?.let(::weatherFromJson),
        pending = json.optJSONArray("pending").objects(::taskFromJson),
        diary = json.optJSONArray("diary").objects(::diaryFromJson),
        photos = json.optJSONArray("photos").objects(::photoFromJson).filter { it.id.isNotEmpty() },
        offlineMarks = json.optJSONArray("offlineMarks").objects(::markFromJson),
        locationDenied = json.optBoolean("locationDenied"),
        measurementsOpen = json.optBoolean("measurementsOpen"),
        timeChoice = enumValue(json.optString("timeChoice"), TimeChoice.MinutesADay),
        addingFromBook = json.optBoolean("addingFromBook"),
        askedMoreContainers = json.optBoolean("askedMoreContainers"),
        pendingContainer = json.optJSONObject("pendingContainer")?.let(::containerFromJson),
        ledger = gardenLedgerFrom(json.optString("ledger").ifEmpty { null }),
    ).withTimeAsChosen()

private fun setupToJson(setup: SetupDraft): JSONObject =
    JSONObject()
        .put("location", setup.location?.let(::placeToJson))
        .put("usedTypedLocation", setup.usedTypedLocation)
        .put("alreadyGrowing", setup.alreadyGrowing ?: JSONObject.NULL)
        .put("existingDescription", setup.existingDescription)
        .put("exposure", setup.exposure)
        .put("outdoorsPlace", setup.outdoorsPlace)
        .put("greenhouseKind", setup.greenhouseKind)
        .put("plants", JSONArray(setup.plants.map(::plantToJson)))
        .put("startMethod", setup.startMethod)
        .put("startedAsNote", setup.startedAsNote)
        .put("container", setup.container?.let(::containerToJson))
        .put("extraContainers", JSONArray(setup.extraContainers.map(::containerToJson)))
        .put("spacesSeen", setup.spacesSeen)
        .put("timeAmount", setup.timeAmount)
        .put("timeUnit", setup.timeUnit)
        .put("timePeriod", setup.timePeriod)
        .put("reviewAccepted", setup.reviewAccepted)

private fun setupFromJson(json: JSONObject): SetupDraft =
    SetupDraft(
        location = json.optJSONObject("location")?.let(::placeFromJson),
        usedTypedLocation = json.optBoolean("usedTypedLocation"),
        alreadyGrowing = json.optBooleanOrNull("alreadyGrowing"),
        existingDescription = json.optString("existingDescription").ifEmpty { null },
        exposure = json.optString("exposure").ifEmpty { null },
        outdoorsPlace = json.optString("outdoorsPlace").ifEmpty { null },
        greenhouseKind = json.optString("greenhouseKind").ifEmpty { null },
        plants = json.optJSONArray("plants").objects(::plantFromJson),
        startMethod = json.optString("startMethod").ifEmpty { null },
        startedAsNote = json.optString("startedAsNote").ifEmpty { null },
        container = json.optJSONObject("container")?.let(::containerFromJson),
        extraContainers = json.optJSONArray("extraContainers").objects(::containerFromJson),
        spacesSeen = json.optBoolean("spacesSeen"),
        timeAmount = json.optIntOrNull("timeAmount"),
        timeUnit = json.optString("timeUnit").ifEmpty { null },
        timePeriod = json.optString("timePeriod").ifEmpty { null },
        reviewAccepted = json.optBoolean("reviewAccepted"),
    )

private fun placeToJson(place: GardenPlace): JSONObject =
    JSONObject()
        .put("label", place.label)
        .put("latitude", place.latitude)
        .put("longitude", place.longitude)
        .put("timezone", place.timezone)
        .put("country", place.country)
        .put("admin1", place.admin1)
        .put("source", place.source)

private fun placeFromJson(json: JSONObject): GardenPlace =
    GardenPlace(
        label = json.optString("label"),
        latitude = json.optDouble("latitude"),
        longitude = json.optDouble("longitude"),
        timezone = json.optString("timezone"),
        country = json.optString("country"),
        admin1 = json.optString("admin1").ifEmpty { null },
        source = json.optString("source").ifEmpty { LOCATION_SOURCE_MANUAL },
    )

private fun plantToJson(plant: DraftPlant): JSONObject =
    JSONObject()
        .put("cropSlug", plant.cropSlug)
        .put("name", plant.name)
        .put("startMethod", plant.startMethod)
        .put("startedAsNote", plant.startedAsNote)
        .put("containerIndex", plant.containerIndex)

private fun plantFromJson(json: JSONObject): DraftPlant =
    DraftPlant(
        cropSlug = json.optString("cropSlug"),
        name = json.optString("name"),
        startMethod = json.optString("startMethod").ifEmpty { null },
        startedAsNote = json.optString("startedAsNote").ifEmpty { null },
        containerIndex = json.optInt("containerIndex"),
    )

private fun containerToJson(container: DraftContainer): JSONObject =
    JSONObject()
        .put("name", container.name)
        .put("shape", container.shape)
        .put("material", container.material)
        .put("place", container.place)
        .put("width", container.width)
        .put("widthUnit", container.widthUnit)
        .put("height", container.height)
        .put("heightUnit", container.heightUnit)

private fun containerFromJson(json: JSONObject): DraftContainer =
    DraftContainer(
        name = json.optString("name").ifEmpty { null },
        shape = json.optString("shape").ifEmpty { null },
        material = json.optString("material").ifEmpty { null },
        place = json.optString("place").ifEmpty { null },
        width = json.optDoubleOrNull("width"),
        widthUnit = json.optString("widthUnit").ifEmpty { null },
        height = json.optDoubleOrNull("height"),
        heightUnit = json.optString("heightUnit").ifEmpty { null },
    )

private fun weatherToJson(weather: DayWeather): JSONObject =
    JSONObject().put("word", weather.word).put("temperatureC", weather.temperatureC)

private fun weatherFromJson(json: JSONObject): DayWeather = DayWeather(json.optString("word"), json.optDouble("temperatureC"))

private fun taskToJson(task: JournalTask): JSONObject =
    JSONObject()
        .put("id", task.id)
        .put("spaceId", task.spaceId)
        .put("plantingId", task.plantingId)
        .put("headline", task.headline)
        .put("body", task.body)
        .put("instructions", task.instructions)
        .put("successCriterion", task.successCriterion)
        .put("templateId", task.templateId)
        .put("status", task.status)
        .put("windowStart", task.windowStart)
        .put("windowEnd", task.windowEnd)
        .put("weatherDependent", task.weatherDependent)
        .put("diaryHeadline", task.diaryHeadline)
        .put("diaryNote", task.diaryNote)

private fun taskFromJson(json: JSONObject): JournalTask =
    JournalTask(
        id = json.optString("id"),
        spaceId = json.optString("spaceId"),
        plantingId = json.optString("plantingId").ifEmpty { null },
        headline = json.optString("headline"),
        body = json.optString("body"),
        instructions = json.optString("instructions"),
        successCriterion = json.optString("successCriterion"),
        templateId = json.optString("templateId"),
        status = json.optString("status").ifEmpty { TASK_STATUS_RELEASED },
        windowStart = json.optString("windowStart"),
        windowEnd = json.optString("windowEnd"),
        weatherDependent = json.optBoolean("weatherDependent"),
        diaryHeadline = json.optString("diaryHeadline").ifEmpty { null },
        diaryNote = json.optString("diaryNote").ifEmpty { null },
    )

private fun diaryToJson(page: CachedDiaryDay): JSONObject =
    JSONObject()
        .put("day", page.day)
        .put("weather", page.weather?.let(::weatherToJson))
        .put("entries", JSONArray(page.entries.map(::entryToJson)))

private fun diaryFromJson(json: JSONObject): CachedDiaryDay =
    CachedDiaryDay(
        day = json.optString("day"),
        weather = json.optJSONObject("weather")?.let(::weatherFromJson),
        entries = json.optJSONArray("entries")?.objects(::entryFromJson) ?: entriesFromLines(json),
    )

private fun entriesFromLines(json: JSONObject): List<DiaryEntry> {
    val answers = json.optJSONArray("answers").strings()
    return json.optJSONArray("written").strings().mapIndexed { index, wording ->
        entryFromLines(wording, answers.getOrNull(index).orEmpty())
    }
}

private fun entryToJson(entry: DiaryEntry): JSONObject =
    JSONObject()
        .put("taskId", entry.taskId)
        .put("wording", entry.wording)
        .put("outcome", entry.outcome)
        .put("reason", entry.reason)
        .put("note", entry.note)

private fun entryFromJson(json: JSONObject): DiaryEntry =
    DiaryEntry(
        taskId = json.optString("taskId").ifEmpty { null },
        wording = json.optString("wording"),
        outcome = json.optString("outcome"),
        reason = json.optString("reason").ifEmpty { null },
        note = json.optString("note").ifEmpty { null },
    )

private fun photoToJson(photo: JournalPhoto): JSONObject =
    JSONObject()
        .put("id", photo.id)
        .put("day", photo.day)
        .put("taskId", photo.taskId)
        .put("state", photo.state.name)

/**
 * A photo stored before photos had names reads with an empty id. It held only a picker address,
 * which no longer opens.
 */
private fun photoFromJson(json: JSONObject): JournalPhoto =
    JournalPhoto(
        id = json.optString("id"),
        day = json.optString("day"),
        taskId = json.optString("taskId"),
        state = photoStateNamed(json.optString("state")),
    )

private fun markToJson(mark: OfflineMark): JSONObject =
    JSONObject()
        .put("taskKey", mark.taskKey)
        .put("occurredAt", mark.occurredAt)
        .put("answer", mark.answer)
        .put("answeredOn", mark.answeredOn)
        .put("note", mark.note)
        .put("photoPath", mark.photoPath)
        .put("synced", mark.synced)
        .put("reason", mark.reason)

private fun markFromJson(json: JSONObject): OfflineMark =
    OfflineMark(
        taskKey = json.optString("taskKey"),
        occurredAt = json.optString("occurredAt"),
        answer = json.optString("answer"),
        answeredOn = json.optString("answeredOn"),
        note = json.optString("note").ifEmpty { null },
        photoPath = json.optString("photoPath").ifEmpty { null },
        synced = json.optBoolean("synced"),
        reason = json.optString("reason").ifEmpty { null },
    )

private inline fun <reified T : Enum<T>> enumValue(
    raw: String,
    fallback: T,
): T = enumValues<T>().find { it.name == raw } ?: fallback

private fun JSONObject.optDoubleOrNull(key: String): Double? = if (!has(key) || isNull(key)) null else optDouble(key)

private fun JSONObject.optIntOrNull(key: String): Int? = if (!has(key) || isNull(key)) null else optInt(key)

private fun JSONObject.optBooleanOrNull(key: String): Boolean? = if (!has(key) || isNull(key)) null else optBoolean(key)

private fun JSONArray?.strings(): List<String> {
    if (this == null) return emptyList()
    return (0 until length()).map { index -> optString(index) }.filter { it.isNotEmpty() }
}

private fun <T> JSONArray?.objects(read: (JSONObject) -> T): List<T> {
    if (this == null) return emptyList()
    return (0 until length()).mapNotNull { index -> optJSONObject(index)?.let(read) }
}
