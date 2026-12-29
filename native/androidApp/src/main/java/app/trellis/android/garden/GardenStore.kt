package app.trellis.android.garden

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import app.trellis.ANSWER_DECLINED
import app.trellis.ANSWER_DONE
import app.trellis.DayForecast
import app.trellis.Destination
import app.trellis.DraftContainer
import app.trellis.DraftPlant
import app.trellis.GardenAccount
import app.trellis.GardenPlace
import app.trellis.GardenerSession
import app.trellis.JournalPhoto
import app.trellis.JournalTheme
import app.trellis.JournalUnits
import app.trellis.LiveServices
import app.trellis.OfflineMark
import app.trellis.OfflineQueue
import app.trellis.PhotoAnswer
import app.trellis.PlaceLookup
import app.trellis.SessionState
import app.trellis.SessionStore
import app.trellis.SetupDraft
import app.trellis.TASK_STATUS_CANCELLED
import app.trellis.TASK_STATUS_COMPLETED
import app.trellis.TaskStatusChange
import app.trellis.answerRecordJson
import app.trellis.canAddPlant
import app.trellis.canAddSpace
import app.trellis.destinationAllowed
import app.trellis.gpsPlaceFromMatch
import app.trellis.isLocalSession
import app.trellis.matchingPlaceForCity
import app.trellis.mustSendAgain
import app.trellis.openingDestination
import app.trellis.photoFileName
import app.trellis.photosAfter
import app.trellis.photosAnswered
import app.trellis.photosBesideTask
import app.trellis.photosRemoved
import app.trellis.sessionAccessToken
import app.trellis.sessionStateFrom
import app.trellis.tapedPhotos
import app.trellis.withoutSampleCoaching
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.util.UUID

class GardenStore(
    private val disk: GardenDisk,
    private val photoFiles: PhotoFiles,
    private val sessions: SessionStore,
    private val places: PlaceLookup,
    private val forecast: DayForecast,
    private val services: LiveServices,
) {
    var book by mutableStateOf(disk.read().withoutSampleCoaching())
        private set

    var sessionState by mutableStateOf(sessionStateFrom(dropLeftoverLocalSession(sessions)))
        private set

    var destination by mutableStateOf(openingDestination(sessionState, book.setup, book.gardenSaved))
        private set

    var pastDay by mutableStateOf<String?>(null)
        private set

    var online by mutableStateOf(true)

    private val oneRefreshAtATime = Mutex()

    private val queue = OfflineQueue().also { it.restore(book.offlineMarks) }

    init {
        photoFiles.keepOnly(tapedPhotos(book.photos).map { it.id })
    }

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

    /**
     * The signed-in session, refreshed once it has run out. Answers null while no session in date can
     * be had.
     */
    suspend fun freshSession(): GardenerSession? =
        oneRefreshAtATime.withLock {
            val held = (sessionState as? SessionState.SignedIn)?.session ?: return null
            val refreshed =
                withContext(Dispatchers.IO) { refreshHeldSession(services, held, System.currentTimeMillis()) }
            settleRefresh(held, refreshed)
            val settled = (sessionState as? SessionState.SignedIn)?.session ?: return null
            settled.takeIf { it.expiresAtEpochMs > System.currentTimeMillis() }
        }

    /**
     * Stores the outcome of a refresh without moving the gardener to another page. Does nothing when
     * the gardener signed out or signed in again while the refresh was on its way.
     *
     * @param refreshed the session to hold, or null when Supabase refused it
     */
    private fun settleRefresh(
        held: GardenerSession,
        refreshed: GardenerSession?,
    ) {
        if ((sessionState as? SessionState.SignedIn)?.session != held) return
        if (refreshed == null) {
            signOut()
            return
        }
        sessions.write(refreshed)
        sessionState = SessionState.SignedIn(refreshed)
    }

    fun searchPlaces(typed: String): List<GardenPlace> = places.search(typed).orEmpty()

    fun placeFromFix(
        latitude: Double,
        longitude: Double,
        city: String?,
    ): GardenPlace? {
        val name = city?.ifBlank { null } ?: return null
        val match = matchingPlaceForCity(name, searchPlaces(name)) ?: return null
        return gpsPlaceFromMatch(match, latitude, longitude)
    }

    fun write(next: PhoneBook) {
        book = next
        disk.write(next)
    }

    /**
     * Changes the stored book. One change runs at a time, because a garden refresh changes it away
     * from the main thread and must not write over a photo added meanwhile.
     */
    @Synchronized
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
        val drafts = book.extraSetups + book.setup
        updateSetup { draft ->
            val plants = draft.plants.toMutableList()
            val index = plants.indexOfFirst { it.name == name }
            if (index >= 0) {
                plants.removeAt(index)
            } else if (canAddPlant(drafts)) {
                plants += DraftPlant(cropSlug(name), name, startMethod = draft.startMethod)
            }
            draft.copy(plants = plants)
        }
    }

    fun startAnotherSpace() {
        val drafts = book.extraSetups + book.setup
        if (!canAddSpace(drafts)) return
        update {
            it.copy(
                extraSetups = it.extraSetups + it.setup,
                setup =
                    SetupDraft(
                        location = it.setup.location,
                        usedTypedLocation = it.setup.usedTypedLocation,
                        alreadyGrowing = it.setup.alreadyGrowing,
                        existingDescription = it.setup.existingDescription,
                    ),
                measurementsOpen = false,
            )
        }
    }

    fun addContainer(container: DraftContainer) {
        if (container.shape == null || container.material == null || container.place == null) return
        updateSetup { draft ->
            draft.copy(extraContainers = draft.extraContainers + container)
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
        val token = sessionAccessToken((sessionState as? SessionState.SignedIn)?.session)
        if (token != null) {
            services.api()?.deleteAccount(token)
        }
        sessions.clear()
        sessionState = SessionState.SignedOut
        write(PhoneBook(settings = book.settings))
        photoFiles.keepOnly(emptyList())
        destination = Destination.Cover
    }

    fun deleteGarden() {
        update {
            it.copy(
                setup = SetupDraft(),
                extraSetups = emptyList(),
                gardenSaved = false,
                pending = emptyList(),
                diary = emptyList(),
                photos = photosRemoved(it.photos),
                weather = null,
                todayIso = "",
            )
        }
        photoFiles.keepOnly(emptyList())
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
     * Asks the product API for this person's rebuild garden. The phone still reads the old public
     * garden rows for tasks and writes, so this call proves the Supabase session reaches the API.
     */
    fun askProductGarden() {
        val token = sessionAccessToken((sessionState as? SessionState.SignedIn)?.session) ?: return
        services.api()?.readGarden(token)
    }

    fun refreshWeather(day: String) {
        val place = book.setup.location ?: return
        val weather = forecast.today(place, day)
        update { it.copy(weather = weather, todayIso = day) }
    }

    /**
     * Writes the local garden. Today opens only when that write holds a complete garden. Account
     * mint and signed garden reads wait.
     */
    fun finishSetup(day: String): Boolean {
        if (!book.setup.copy(reviewAccepted = true).readyToSave()) {
            destination = Destination.SetupReview
            return false
        }
        val pending = withoutSampleCoaching(book.pending)
        update {
            it.copy(
                gardenSaved = true,
                setup = it.setup.copy(reviewAccepted = true),
                todayIso = day,
                pending = pending,
                addingFromBook = false,
            )
        }
        if (!disk.read().gardenSaved) {
            destination = Destination.SetupReview
            return false
        }
        refreshWeather(day)
        destination = Destination.Today
        return true
    }

    fun markDone(
        taskId: String,
        day: String,
        nowIso: String,
    ) {
        mark(taskId, ANSWER_DONE, TASK_STATUS_COMPLETED, reason = "done", note = null, day, nowIso)
    }

    fun markNotDone(
        taskId: String,
        reason: String,
        note: String,
        day: String,
        nowIso: String,
    ) {
        mark(taskId, ANSWER_DECLINED, TASK_STATUS_CANCELLED, reason, note.ifBlank { null }, day, nowIso)
    }

    /**
     * Copies a picked photo into the journal and tapes it to today's page.
     *
     * @param uri - the picker's address, which opens only until the phone restarts
     * @param taskId - empty when the photo belongs to the page
     */
    suspend fun addPhoto(
        uri: String,
        taskId: String,
    ) {
        val owner = (sessionState as? SessionState.SignedIn)?.session?.userId ?: return
        val photo = JournalPhoto(UUID.randomUUID().toString(), owner, gardenDay(), taskId)
        val kept = withContext(Dispatchers.IO) { photoFiles.keep(uri, photo.id) }
        if (kept) update { it.copy(photos = it.photos + photo) }
    }

    fun settlePhoto(
        sent: JournalPhoto,
        answer: PhotoAnswer,
    ) {
        update { it.copy(photos = photosAfter(it.photos, sent, answer)) }
    }

    fun photosFor(
        taskId: String,
        day: String,
    ): List<JournalPhoto> = photosBesideTask(book.photos, taskId, day)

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

    fun gardenDay(): String = gardenDayIso(book.setup.location?.timezone)

    private fun mark(
        taskId: String,
        answer: String,
        status: String,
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
                photoPath = photosFor(taskId, day).lastOrNull()?.let { photoFileName(it.id) },
                synced = false,
            )
        queue.enqueue(mark)
        update {
            it.copy(
                pending = remaining,
                diary = diary.sortedByDescending { page -> page.day },
                photos = photosAnswered(it.photos, taskId, day),
                todayIso = day,
                offlineMarks = queue.snapshot(),
            )
        }
        if (online) sendMark(mark, status, reason, note, nowIso)
    }

    private fun sendMark(
        mark: OfflineMark,
        status: String,
        reason: String,
        note: String?,
        nowIso: String,
    ) {
        val account = liveAccount() ?: return
        if (mustSendAgain(account.recordAnswer(answerRecordJson(mark)))) return
        val moved =
            account.setTaskStatus(
                TaskStatusChange(
                    taskId = mark.taskKey,
                    status = status,
                    reason = reason,
                    detail = note ?: "",
                    effectiveAt = nowIso,
                ),
            )
        if (mustSendAgain(moved)) return
        queue.markSynced(mark.taskKey, mark.occurredAt)
        update { it.copy(offlineMarks = queue.snapshot()) }
    }

    private fun syncMarks() {
        if (!online) return
        for (mark in queue.pending()) {
            val status = if (mark.answer == ANSWER_DONE) TASK_STATUS_COMPLETED else TASK_STATUS_CANCELLED
            sendMark(mark, status, mark.answer, mark.note, mark.occurredAt)
        }
    }

    private fun liveAccount(): GardenAccount? {
        val session = (sessionState as? SessionState.SignedIn)?.session ?: return null
        if (isLocalSession(session)) return null
        return services.gardenAccount(session)
    }
}

/**
 * Drops a leftover phone-only session so a later read is signed out.
 */
private fun dropLeftoverLocalSession(sessions: SessionStore): SessionStore {
    if (isLocalSession(sessions.read())) sessions.clear()
    return sessions
}

private fun PhoneBook.withoutSampleCoaching(): PhoneBook = copy(pending = withoutSampleCoaching(pending))

/**
 * The garden's local calendar day. A missing or unknown timezone uses the phone's zone.
 */
fun gardenDayIso(
    timezone: String?,
    now: Instant = Instant.now(),
): String {
    val zone =
        timezone
            ?.let { id -> runCatching { ZoneId.of(id) }.getOrNull() }
            ?: ZoneId.systemDefault()
    return now.atZone(zone).toLocalDate().toString()
}

fun nowIso(): String = Instant.now().toString()
