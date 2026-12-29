package app.trellis.android.garden

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import app.trellis.ANSWER_DECLINED
import app.trellis.ANSWER_DONE
import app.trellis.DayForecast
import app.trellis.Destination
import app.trellis.DraftPlant
import app.trellis.GardenAccount
import app.trellis.GardenPlace
import app.trellis.GardenerSession
import app.trellis.JournalTheme
import app.trellis.JournalUnits
import app.trellis.LOCATION_SOURCE_GPS
import app.trellis.LiveServices
import app.trellis.OfflineMark
import app.trellis.OfflineQueue
import app.trellis.PlaceLookup
import app.trellis.SessionState
import app.trellis.SessionStore
import app.trellis.SetupDraft
import app.trellis.TASK_STATUS_CANCELLED
import app.trellis.TASK_STATUS_COMPLETED
import app.trellis.TaskStatusChange
import app.trellis.answerRecordJson
import app.trellis.clerkAccessToken
import app.trellis.destinationAllowed
import app.trellis.openingDestination
import app.trellis.recordRebuildAnswer
import app.trellis.saveRebuildGarden
import app.trellis.sessionStateFrom
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneOffset

private const val PLANT_LIMIT = 10

class GardenStore(
    private val disk: GardenDisk,
    private val sessions: SessionStore,
    private val places: PlaceLookup,
    private val forecast: DayForecast,
    private val services: LiveServices,
    private val appVersion: String,
) {
    var book by mutableStateOf(disk.read())
        private set

    var sessionState by mutableStateOf(sessionStateFrom(sessions))
        private set

    var destination by mutableStateOf(openingDestination(sessionState, book.setup, book.gardenSaved))
        private set

    var pastDay by mutableStateOf<String?>(null)
        private set

    var online by mutableStateOf(true)

    private val queue = OfflineQueue().also { it.restore(book.offlineMarks) }

    fun go(next: Destination) {
        if (!destinationAllowed(sessionState, next)) return
        destination = next
        if (next is Destination.Past) pastDay = next.day
    }

    fun keepIfSignedIn(
        outcome: SignInOutcome,
        session: GardenerSession?,
    ): SignInOutcome {
        if (outcome != SignInOutcome.SignedIn || session == null) return outcome
        sessions.write(session)
        sessionState = SessionState.SignedIn(session)
        destination = openingDestination(sessionState, book.setup, book.gardenSaved)
        return outcome
    }

    fun recordSignedIn() {
        record("gardener_signed_in", signedInId())
    }

    fun recordOpened() {
        record("app_opened", signedInId())
    }

    fun searchPlaces(typed: String): List<GardenPlace> = places.search(typed).orEmpty()

    fun placeFromFix(
        latitude: Double,
        longitude: Double,
        city: String?,
        region: String?,
        country: String?,
    ): GardenPlace? {
        val timezone = places.timezoneAt(latitude, longitude) ?: return null
        val name = city?.ifBlank { null } ?: return null
        val label = if (region.isNullOrBlank()) name else "$name, $region"
        return GardenPlace(
            label = label,
            latitude = latitude,
            longitude = longitude,
            timezone = timezone,
            country = country ?: "",
            admin1 = region,
            source = LOCATION_SOURCE_GPS,
        )
    }

    fun write(next: PhoneBook) {
        book = next
        disk.write(next)
    }

    fun update(change: (PhoneBook) -> PhoneBook) {
        write(change(book))
    }

    fun updateSetup(change: (SetupDraft) -> SetupDraft) {
        update { it.copy(setup = change(it.setup)) }
    }

    fun choosePlace(place: GardenPlace) {
        val imperial = place.country == "US" || place.country == "LR" || place.country == "MM"
        val units =
            if (imperial) {
                JournalUnits(app.trellis.TemperatureUnit.Fahrenheit, app.trellis.LengthUnit.Inches)
            } else {
                JournalUnits(app.trellis.TemperatureUnit.Celsius, app.trellis.LengthUnit.Centimetres)
            }
        update {
            it.copy(
                setup = it.setup.copy(location = place),
                settings = it.settings.copy(units = units),
                locationDenied = false,
            )
        }
    }

    fun startSpace(kind: SpaceKind) {
        updateSetup {
            it.copy(
                exposure = exposureOf(kind),
                outdoorsPlace = null,
                greenhouseKind = null,
            )
        }
    }

    fun togglePlant(name: String) {
        updateSetup { draft ->
            val plants = draft.plants.toMutableList()
            val index = plants.indexOfFirst { it.name == name }
            if (index >= 0) {
                plants.removeAt(index)
            } else if (plants.size < PLANT_LIMIT) {
                plants += DraftPlant(cropSlug(name), name)
            }
            draft.copy(plants = plants)
        }
    }

    fun startAnotherSpace() {
        update {
            it.copy(
                extraSetups = it.extraSetups + it.setup,
                setup =
                    SetupDraft(
                        location = it.setup.location,
                        usedTypedLocation = it.setup.usedTypedLocation,
                    ),
                measurementsOpen = false,
            )
        }
    }

    fun setTime(
        amount: Int,
        choice: TimeChoice,
    ) {
        val unit = if (choice == TimeChoice.HoursADay) "hour" else "minute"
        val period = if (choice == TimeChoice.MinutesAWeek || choice == TimeChoice.OnceAWeek) "week" else "day"
        update {
            it.copy(
                timeChoice = choice,
                setup = it.setup.copy(timeAmount = amount, timeUnit = unit, timePeriod = period),
            )
        }
    }

    fun setTheme(theme: JournalTheme) {
        update { it.copy(settings = it.settings.copy(theme = theme)) }
    }

    fun setUnits(units: JournalUnits) {
        update { it.copy(settings = it.settings.copy(units = units)) }
    }

    fun setNotifications(on: Boolean) {
        update { it.copy(settings = it.settings.copy(notificationsOn = on)) }
    }

    fun signOut() {
        sessions.clear()
        sessionState = SessionState.SignedOut
        destination = Destination.Cover
    }

    fun deleteAccount() {
        val token = clerkAccessToken((sessionState as? SessionState.SignedIn)?.session)
        if (token != null) {
            services.api()?.deleteAccount(token)
        }
        sessions.clear()
        sessionState = SessionState.SignedOut
        write(PhoneBook(settings = book.settings))
        destination = Destination.Cover
    }

    fun deleteGarden() {
        write(
            book.copy(
                setup = SetupDraft(),
                extraSetups = emptyList(),
                gardenSaved = false,
                pending = emptyList(),
                diary = emptyList(),
                photos = emptyList(),
                weather = null,
                todayIso = "",
            ),
        )
        destination = Destination.SetupLocation
    }

    fun removeSavedPlant(name: String) {
        updateSetup { draft ->
            draft.copy(plants = draft.plants.filter { it.name != name })
        }
    }

    fun refreshGarden(day: String) {
        syncMarks()
        askProductGarden()
        refreshWeather(day)
    }

    /**
     * Asks the product API for this person's rebuild garden. The phone does not show the answer
     * yet, so this call only proves the Clerk token reaches the API without sending it to Supabase.
     */
    fun askProductGarden() {
        val token = clerkAccessToken((sessionState as? SessionState.SignedIn)?.session) ?: return
        services.api()?.readGarden(token)
    }

    fun refreshWeather(day: String) {
        val place = book.setup.location ?: return
        val weather = forecast.today(place, day) ?: return
        update { it.copy(weather = weather, todayIso = day) }
    }

    fun finishSetup(day: String) {
        val drafts = book.extraSetups + book.setup
        saveLiveGarden(drafts, day)
        val account = liveAccount()
        val released = account?.readReleasedTasks().orEmpty()
        val pending = released.ifEmpty { sampleJournalTasks() }
        write(
            book.copy(
                gardenSaved = true,
                setup = book.setup.copy(reviewAccepted = true),
                todayIso = day,
                pending = pending,
            ),
        )
        refreshWeather(day)
        destination = Destination.Today
    }

    fun markDone(
        taskId: String,
        day: String,
        nowIso: String,
    ) {
        mark(taskId, ANSWER_DONE, reason = "done", note = null, day, nowIso)
    }

    fun markNotDone(
        taskId: String,
        reason: String,
        note: String,
        day: String,
        nowIso: String,
    ) {
        mark(taskId, ANSWER_DECLINED, reason, note.ifBlank { null }, day, nowIso)
    }

    fun addPhoto(uri: String) {
        val tilt = if (book.photos.size % 2 == 0) -6f else 5f
        update { it.copy(photos = it.photos + TapedPhoto(uri, tilt)) }
    }

    fun changePast(
        day: String,
        index: Int,
        done: Boolean,
    ) {
        val diary =
            book.diary.map { page ->
                if (page.day != day) {
                    page
                } else {
                    val answers = page.answers.toMutableList()
                    if (index in answers.indices) {
                        answers[index] = if (done) "Did it." else "Not done."
                    }
                    page.copy(answers = answers)
                }
            }
        update { it.copy(diary = diary) }
    }

    private fun mark(
        taskId: String,
        answer: String,
        reason: String,
        note: String?,
        day: String,
        nowIso: String,
    ) {
        val task = book.pending.find { it.id == taskId } ?: return
        val remaining = book.pending.filter { it.id != taskId }
        val written = task.diaryHeadline ?: task.headline
        val answerLine = if (answer == ANSWER_DONE) "Did it." else reason
        val todayPage =
            CachedDiaryDay(
                day = day,
                weather = book.weather,
                written =
                    listOf(written) + (
                        book.diary
                            .find { it.day == day }
                            ?.written
                            .orEmpty()
                    ),
                answers =
                    listOf(answerLine) + (
                        book.diary
                            .find { it.day == day }
                            ?.answers
                            .orEmpty()
                    ),
            )
        val diary = listOf(todayPage) + book.diary.filter { it.day != day }
        val mark =
            OfflineMark(
                taskKey = taskId,
                occurredAt = nowIso,
                answer = answer,
                answeredOn = day,
                note = note,
                photoPath = book.photos.lastOrNull()?.uri,
                synced = false,
            )
        queue.enqueue(mark)
        write(
            book.copy(
                pending = remaining,
                diary = diary.sortedByDescending { it.day },
                todayIso = day,
                offlineMarks = queue.snapshot(),
            ),
        )
    }

    /**
     * Sends the answer just marked on this phone. Android refuses network calls on the main thread,
     * so call this off it.
     */
    fun sendAnswer(
        taskId: String,
        reason: String,
    ) {
        val mark = queue.pending().findLast { it.taskKey == taskId } ?: return
        record("journal_answer_marked", signedInId(), mapOf("outcome" to mark.answer))
        if (online) sendMark(mark, reason)
    }

    /**
     * Sends one queued answer.
     *
     * @param reason null when the answer waited offline, because the queue holds no reason
     */
    private fun sendMark(
        mark: OfflineMark,
        reason: String?,
    ) {
        if (sendRebuildMark(mark, reason)) return
        val account = liveAccount() ?: return
        account.recordAnswer(answerRecordJson(mark)) ?: return
        account.setTaskStatus(
            TaskStatusChange(
                taskId = mark.taskKey,
                status = if (mark.answer == ANSWER_DONE) TASK_STATUS_COMPLETED else TASK_STATUS_CANCELLED,
                reason = reason ?: mark.answer,
                detail = mark.note ?: "",
                effectiveAt = mark.occurredAt,
            ),
        )
        queue.markSynced(mark.taskKey, mark.occurredAt)
        update { it.copy(offlineMarks = queue.snapshot()) }
    }

    private fun saveLiveGarden(
        drafts: List<SetupDraft>,
        day: String,
    ) {
        val token = productToken()
        val api = services.api()
        if (token != null && api != null) {
            if (saveRebuildGarden(api, token, appVersion, drafts)) record("garden_saved", signedInId())
            return
        }
        val account = liveAccount() ?: return
        saveGardenOnce(account, drafts, day)
    }

    private fun sendRebuildMark(
        mark: OfflineMark,
        reason: String?,
    ): Boolean {
        val token = productToken() ?: return false
        val api = services.api() ?: return false
        if (!recordRebuildAnswer(api, token, appVersion, mark, reason)) return false
        queue.markSynced(mark.taskKey, mark.occurredAt)
        update { it.copy(offlineMarks = queue.snapshot()) }
        return true
    }

    private fun productToken(): String? = clerkAccessToken((sessionState as? SessionState.SignedIn)?.session)

    private fun signedInId(): String = (sessionState as? SessionState.SignedIn)?.session?.userId ?: "android-unsigned"

    private fun record(
        event: String,
        distinctId: String,
        extra: Map<String, String> = emptyMap(),
    ) {
        services.recordProductEvent(
            event,
            distinctId,
            appVersion,
            extra + mapOf("surface" to "android"),
        )
    }

    private fun syncMarks() {
        if (!online) return
        for (mark in queue.pending()) {
            sendMark(mark, reason = null)
        }
    }

    private fun liveAccount(): GardenAccount? = null
}

fun todayIso(): String = LocalDate.now(ZoneOffset.UTC).toString()

fun nowIso(): String = Instant.now().toString()
