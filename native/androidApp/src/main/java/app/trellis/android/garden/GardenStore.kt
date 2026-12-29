package app.trellis.android.garden

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import app.trellis.ANSWER_DECLINED
import app.trellis.ANSWER_DONE
import app.trellis.AccountApi
import app.trellis.AccountCheck
import app.trellis.AnsweredDay
import app.trellis.ApiClient
import app.trellis.ContainerSpot
import app.trellis.DayForecast
import app.trellis.Destination
import app.trellis.DraftContainer
import app.trellis.DraftPlant
import app.trellis.GardenConflict
import app.trellis.GardenLedger
import app.trellis.GardenPlace
import app.trellis.GardenSync
import app.trellis.GardenerSession
import app.trellis.JournalPhoto
import app.trellis.JournalSettings
import app.trellis.JournalTheme
import app.trellis.JournalUnits
import app.trellis.LiveServices
import app.trellis.OfflineMark
import app.trellis.OfflineQueue
import app.trellis.PhotoAnswer
import app.trellis.PlaceLookup
import app.trellis.START_NOT_ASKED
import app.trellis.START_OTHER
import app.trellis.START_SEEDS
import app.trellis.START_YOUNG_PLANTS
import app.trellis.SessionState
import app.trellis.SessionStore
import app.trellis.SetupDraft
import app.trellis.TIME_A_DAY
import app.trellis.TIME_A_WEEK
import app.trellis.TIME_HOUR
import app.trellis.TIME_MINUTE
import app.trellis.TIME_ONCE_A_WEEK
import app.trellis.accountCheckAfter
import app.trellis.accountCheckBefore
import app.trellis.canAddPlant
import app.trellis.canAddSpace
import app.trellis.containerAt
import app.trellis.destinationAllowed
import app.trellis.draftsWithContainer
import app.trellis.emptyGardenLedger
import app.trellis.gpsPlaceFromMatch
import app.trellis.isLocalSession
import app.trellis.ledgerAfterGardenDeleted
import app.trellis.ledgerOwnedBy
import app.trellis.matchingPlaceForCity
import app.trellis.openingDestination
import app.trellis.photoFileName
import app.trellis.photosAfter
import app.trellis.photosAnswered
import app.trellis.photosBesideTask
import app.trellis.photosMayMove
import app.trellis.photosSentAgain
import app.trellis.photosStillOnAccount
import app.trellis.photosWithout
import app.trellis.prepareGarden
import app.trellis.readDaysBefore
import app.trellis.sendAnswers
import app.trellis.sessionAccessToken
import app.trellis.sessionStateFrom
import app.trellis.startedAsNoteFor
import app.trellis.syncGarden
import app.trellis.withoutSampleCoaching
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.time.Instant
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
    var sessionState by mutableStateOf(sessionStateFrom(dropLeftoverLocalSession(sessions)))
        private set

    var book by mutableStateOf(bookAtLaunch())
        private set

    var destination by mutableStateOf(openingDestination(sessionState, book.setup, book.gardenSaved))
        private set

    var pastDay by mutableStateOf<String?>(null)
        private set

    var online by mutableStateOf(true)

    var syncRequest by mutableIntStateOf(0)
        private set

    var accountCheck by mutableStateOf(checkBeforeAccountAnswers())
        private set

    var gardenConflict by mutableStateOf<GardenConflict?>(null)
        private set

    private var plantToReplace: String? = null

    private var containerToFinish: ContainerSpot? = null

    @Volatile private var olderDaysWanted = false

    private val lock = Any()

    private val queue = OfflineQueue().also { it.restore(book.offlineMarks) }

    init {
        photoFiles.keepOnly(disk.everyPhotoId())
    }

    fun go(next: Destination) {
        if (!destinationAllowed(sessionState, next)) return
        if (next is Destination.GardenBook) {
            plantToReplace = null
            containerToFinish = null
        }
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
        openHeldBook()
        return outcome
    }

    /**
     * Opens the signed-in gardener's own book. Setup waits until the account has said whether it
     * holds a garden.
     */
    fun openHeldBook() {
        val session = (sessionState as? SessionState.SignedIn)?.session ?: return
        openBookOf(session.userId)
        accountCheck = checkBeforeAccountAnswers()
        destination = openingDestination(sessionState, book.setup, book.gardenSaved)
        requestSync()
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

    /**
     * Changes the book and keeps it on the phone. A saved garden that changed is sent to the account.
     */
    fun update(change: (PhoneBook) -> PhoneBook) {
        val before = book
        val after = keep(change)
        if (after.gardenSaved && (!before.gardenSaved || before.drafts() != after.drafts())) requestSync()
    }

    /**
     * Asks for one more sync. Requests made while one runs are answered together by the next.
     */
    fun requestSync() {
        synchronized(lock) { syncRequest += 1 }
    }

    fun checkAccountAgain() {
        accountCheck = AccountCheck.Checking
        requestSync()
    }

    /**
     * Drops the garden on this phone, which the account never had, and shows the account's.
     */
    fun keepAccountGarden() {
        keepDroppingPhotos { it.withoutGarden().copy(ledger = emptyGardenLedger(it.ledger.ownerId)) }
        destination = openingDestination(sessionState, book.setup, book.gardenSaved)
        checkAccountAgain()
    }

    /**
     * Deletes the garden on the account, then sends the one on this phone in its place.
     */
    fun keepPhoneGarden() {
        keep { it.copy(ledger = ledgerAfterGardenDeleted(it.ledger), photos = photosSentAgain(it.photos)) }
        checkAccountAgain()
    }

    private fun checkBeforeAccountAnswers(): AccountCheck =
        if (sessionState is SessionState.SignedIn) accountCheckBefore(book.phoneGarden()) else AccountCheck.Settled

    private fun keep(change: (PhoneBook) -> PhoneBook): PhoneBook =
        synchronized(lock) {
            change(book).also {
                book = it
                disk.write(it)
            }
        }

    /**
     * Makes a change that may take photos off this person's pages, and deletes their images.
     */
    private fun keepDroppingPhotos(change: (PhoneBook) -> PhoneBook): PhoneBook =
        synchronized(lock) {
            val held = book.photos.map { it.id }
            keep(change).also { after -> photoFiles.delete(held - after.photos.map { it.id }.toSet()) }
        }

    /**
     * Reads the stored book. One from before books had an owner belongs to the account this phone
     * already holds, and stays without an owner when there is none.
     */
    private fun bookAtLaunch(): PhoneBook {
        val stored = disk.read().withoutSampleCoaching()
        val heldUserId = (sessionState as? SessionState.SignedIn)?.session?.userId
        if (stored.ledger.ownerId != null || heldUserId == null) return stored
        return stored.copy(ledger = ledgerOwnedBy(stored.ledger, heldUserId)).also(disk::write)
    }

    /**
     * Opens the book of the person who signed in. Any other book on this phone is put away, so it is
     * never shown or sent to this account.
     */
    private fun openBookOf(userId: String) {
        keep { held ->
            val ownerId = held.ledger.ownerId
            when (ownerId) {
                userId -> {
                    held
                }

                null -> {
                    if (held.holdsSomething()) disk.setAsideUnowned(held)
                    ownBookOf(userId, held.settings)
                }

                else -> {
                    disk.setAside(ownerId, held)
                    ownBookOf(userId, held.settings)
                }
            }
        }
    }

    private fun ownBookOf(
        userId: String,
        settings: JournalSettings,
    ): PhoneBook {
        val own = disk.takeBack(userId) ?: PhoneBook(settings = settings, ledger = emptyGardenLedger(userId))
        queue.restore(own.offlineMarks)
        return own
    }

    fun updateSetup(change: (SetupDraft) -> SetupDraft) {
        update { it.copy(setup = change(it.setup)) }
    }

    fun choosePlace(place: GardenPlace) {
        update {
            it.copy(
                setup = it.setup.copy(location = place),
                settings = it.settings.copy(units = unitsFor(place.country)),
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

    /**
     * Opens the plant list to choose a plant the account could not name. The earlier plant stays
     * until another one is chosen.
     */
    fun choosePlantAgain(name: String) {
        update { it.copy(addingFromBook = true) }
        go(Destination.GardenAddPlant)
        plantToReplace = name
    }

    /**
     * Adds a plant to a garden that is already saved, or puts it in place of the one being chosen
     * again. Setup's answer covers only the plants chosen there, so it is never used here.
     *
     * @param startMethod - [START_SEEDS], [START_YOUNG_PLANTS] or [START_OTHER]. Null saves the plant with no
     * answer.
     * @param startedAsNote - the gardener's own words, kept only with [START_OTHER].
     */
    fun addPlant(
        name: String,
        startMethod: String? = null,
        startedAsNote: String? = null,
    ) {
        val note = startedAsNoteFor(startMethod, startedAsNote)
        val chosen = DraftPlant(cropSlug(name), name, startMethod, startedAsNote = note)
        plantToReplace?.let { earlierName ->
            update { it.withPlantReplaced(earlierName, chosen) }
            return go(Destination.GardenBook)
        }
        val drafts = book.drafts()
        val alreadyHeld = drafts.any { draft -> draft.plants.any { it.name == name } }
        if (alreadyHeld || !canAddPlant(drafts)) return
        updateSetup { it.copy(plants = it.plants + chosen.copy(startMethod = startMethod ?: START_NOT_ASKED)) }
    }

    fun togglePlant(name: String) {
        if (plantToReplace != null) return addPlant(name)
        val drafts = book.drafts()
        when {
            book.setup.plants.any { it.name == name } -> removeSavedPlant(name)
            book.gardenSaved -> addPlant(name)
            canAddPlant(drafts) -> updateSetup { it.copy(plants = it.plants + DraftPlant(cropSlug(name), name)) }
        }
    }

    fun startAnotherSpace() {
        val drafts = book.drafts()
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

    /**
     * Opens the container page on one the account cannot take yet.
     */
    fun finishContainer(spot: ContainerSpot) {
        val unfinished = containerAt(book.drafts(), spot) ?: return
        update { it.copy(addingFromBook = true, pendingContainer = unfinished, measurementsOpen = unfinished.width != null) }
        go(Destination.GardenAddContainer)
        containerToFinish = spot
    }

    fun addContainer(container: DraftContainer) {
        if (container.shape == null || container.material == null || container.place == null) return
        containerToFinish?.let { spot ->
            containerToFinish = null
            return update { it.withDrafts(draftsWithContainer(it.drafts(), spot, container)) }
        }
        updateSetup { draft ->
            draft.copy(extraContainers = draft.extraContainers + container)
        }
    }

    fun setTime(
        amount: Int,
        choice: TimeChoice,
    ) {
        val unit = if (choice == TimeChoice.HoursADay) TIME_HOUR else TIME_MINUTE
        val period =
            when (choice) {
                TimeChoice.MinutesADay, TimeChoice.HoursADay -> TIME_A_DAY
                TimeChoice.MinutesAWeek -> TIME_A_WEEK
                TimeChoice.OnceAWeek -> TIME_ONCE_A_WEEK
            }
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
        accountCheck = AccountCheck.Settled
        destination = Destination.Cover
    }

    fun deleteAccount() {
        val token = sessionAccessToken((sessionState as? SessionState.SignedIn)?.session)
        if (token != null) {
            services.api()?.deleteAccount(token)
        }
        sessions.clear()
        sessionState = SessionState.SignedOut
        accountCheck = AccountCheck.Settled
        keepDroppingPhotos {
            queue.restore(emptyList())
            PhoneBook(settings = it.settings)
        }
        destination = Destination.Cover
    }

    fun deleteGarden() {
        keepDroppingPhotos {
            queue.restore(emptyList())
            it.withoutGarden().copy(ledger = ledgerAfterGardenDeleted(it.ledger), offlineMarks = emptyList())
        }
        destination = Destination.SetupLocation
        requestSync()
    }

    fun removeSavedPlant(name: String) {
        updateSetup { draft ->
            draft.copy(plants = draft.plants.filter { it.name != name })
        }
    }

    fun refreshWeather(day: String) {
        val owner = book.ledger.ownerId
        val place = book.setup.location ?: return
        val weather = forecast.today(place, day)
        update {
            val sameGarden = it.ledger.ownerId == owner && it.setup.location == place
            if (sameGarden) it.copy(weather = weather, todayIso = day) else it
        }
    }

    /**
     * Writes the local garden. Today opens only when that write holds a complete garden. The account
     * gets it afterwards, so a gardener with no signal can still finish.
     */
    fun finishSetup(day: String): Boolean {
        if (!book.setup.copy(reviewAccepted = true).readyToSave()) {
            destination = Destination.SetupReview
            return false
        }
        update {
            it.copy(
                gardenSaved = true,
                setup = it.setup.copy(reviewAccepted = true),
                todayIso = day,
                pending = withoutSampleCoaching(it.pending),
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
        mark(GivenAnswer(taskId, ANSWER_DONE, reason = null, note = null, day, nowIso))
    }

    fun markNotDone(
        taskId: String,
        reason: String,
        note: String,
        day: String,
        nowIso: String,
    ) {
        mark(GivenAnswer(taskId, ANSWER_DECLINED, reason, note.ifBlank { null }, day, nowIso))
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
        val photo = JournalPhoto(UUID.randomUUID().toString(), gardenDay(), taskId)
        val kept = withContext(Dispatchers.IO) { photoFiles.keep(uri, photo.id) }
        if (!kept) return
        keep { it.copy(photos = it.photos + photo) }
        requestSync()
    }

    fun settlePhoto(
        sent: JournalPhoto,
        answer: PhotoAnswer,
    ) {
        keep { it.copy(photos = photosAfter(it.photos, sent, answer)) }
    }

    /**
     * Takes a photo off its page at once. The account is told on the next pass that reaches it.
     */
    fun removePhoto(photoId: String) {
        keep { it.copy(photos = photosWithout(it.photos, photoId)) }
        photoFiles.delete(listOf(photoId))
        val openPage = (destination as? Destination.Past)?.day
        if (openPage != null && book.diaryPages(gardenDay()).none { it.day == openPage }) go(Destination.Diary)
        requestSync()
    }

    /**
     * Drops the photos this person removed on another phone.
     */
    fun dropPhotosRemovedElsewhere(
        onAccount: List<JournalPhoto>,
        personId: String,
    ) {
        keepDroppingPhotos {
            if (photosMayMove(it.heldPhotos(), personId)) it.copy(photos = photosStillOnAccount(it.photos, onAccount)) else it
        }
    }

    /**
     * Tapes a photo the account sent to its page. Its image goes again when the garden was deleted,
     * or another person signed in, while it was on its way.
     */
    fun addFetchedPhoto(
        photo: JournalPhoto,
        personId: String,
    ) {
        val after = keep { if (photosMayMove(it.heldPhotos(), personId)) it.copy(photos = it.photos + photo) else it }
        if (photo !in after.photos) photoFiles.delete(listOf(photo.id))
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
                    val entries = page.entries.toMutableList()
                    if (index in entries.indices) {
                        val outcome = if (done) ANSWER_DONE else ANSWER_DECLINED
                        entries[index] = entries[index].copy(outcome = outcome, reason = null)
                    }
                    page.copy(entries = entries)
                }
            }
        update { it.copy(diary = diary) }
    }

    fun gardenDay(): String = gardenDayIso(book.setup.location?.timezone)

    private fun mark(given: GivenAnswer) {
        val task = book.pending.find { it.id == given.taskId } ?: return
        val mark =
            OfflineMark(
                taskKey = given.taskId,
                occurredAt = given.at,
                answer = given.answer,
                answeredOn = given.day,
                note = given.note,
                photoPath = photosFor(given.taskId, given.day).lastOrNull()?.let { photoFileName(it.id) },
                synced = false,
                reason = given.reason,
            )
        keep {
            queue.enqueue(mark)
            val photos = photosAnswered(it.photos, given.taskId, given.day)
            it.withAnswer(task, mark).copy(photos = photos, offlineMarks = queue.snapshot())
        }
        requestSync()
    }

    /**
     * Sends what this phone holds and reads what the account holds. Answers go first, so today's
     * page already counts them. Runs off the main thread, one at a time.
     */
    fun syncAccount() {
        val askedBefore = syncRequest
        val sync = syncWithAccount()
        if (book.gardenSaved && book.weather == null) refreshWeather(gardenDay())
        val anotherSyncFollows = syncRequest != askedBefore
        if (anotherSyncFollows || sessionState !is SessionState.SignedIn) return
        gardenConflict = sync?.conflict ?: gardenConflict
        accountCheck = accountCheckAfter(accountCheck, sync, book.phoneGarden())
    }

    private fun syncWithAccount(): GardenSync? {
        val session = freshSession() ?: return null
        val account = services.account(session) ?: return null
        val api = services.api() ?: return null
        settleAnswers(account, session.userId)
        val sync = syncSavedGarden(api, account, session.userId)
        if (sync != null && sync.conflict == null) readJournal(account, session.userId)
        return sync
    }

    /**
     * Answers the held session, renewed once it has expired, or null when it cannot be used now. Only
     * the sync and the photo pass after it call this, one at a time.
     */
    fun freshSession(): GardenerSession? {
        val held = (sessionState as? SessionState.SignedIn)?.session ?: return null
        val refreshed = refreshHeldSession(services, held, Instant.now().toEpochMilli())
        if (refreshed != held) settleRefresh(held, refreshed)
        return refreshed?.takeIf { sessionState == SessionState.SignedIn(it) }
    }

    private fun settleAnswers(
        account: AccountApi,
        userId: String,
    ) {
        val waiting = synchronized(lock) { if (book.ledger.ownerId == userId) queue.pending() else emptyList() }
        for (mark in sendAnswers(account, waiting)) {
            keep {
                queue.markSynced(mark.taskKey, mark.occurredAt)
                it.copy(offlineMarks = queue.snapshot())
            }
        }
    }

    private fun syncSavedGarden(
        api: ApiClient,
        account: AccountApi,
        userId: String,
    ): GardenSync? {
        val phone = book.phoneGarden()
        if (phone.ledger.ownerId != userId) return null
        val ledger = if (phone.drafts.isEmpty()) phone.ledger else prepareGarden(api, phone)
        if (!keepLedger(phone.ledger, ledger)) {
            requestSync()
            return null
        }
        return syncGarden(account, phone.drafts, ledger).also { applySync(phone.drafts, ledger, it) }
    }

    /**
     * Keeps the row ids before they are sent. Answers false when the garden was deleted, or another
     * person signed in, since this sync began.
     */
    private fun keepLedger(
        expected: GardenLedger,
        next: GardenLedger,
    ): Boolean {
        val kept = keep { if (it.ledger == expected) it.copy(ledger = next) else it }
        return kept.ledger == next
    }

    private fun applySync(
        sent: List<SetupDraft>,
        ledger: GardenLedger,
        sync: GardenSync,
    ) {
        val hadGarden = book.gardenSaved
        var changedMeanwhile = false
        val after =
            keepDroppingPhotos {
                val now = it.phoneGarden().drafts
                changedMeanwhile = it.ledger != ledger || now != sent
                val drafts = sync.drafts
                when {
                    it.ledger != ledger -> it
                    now != sent -> it.copy(ledger = sync.delivered)
                    drafts == null || drafts == now -> it.copy(ledger = sync.ledger)
                    else -> it.withGarden(drafts).copy(ledger = sync.ledger)
                }
            }
        if (changedMeanwhile) requestSync()
        if (after.gardenSaved != hadGarden) destination = openingDestination(sessionState, after.setup, after.gardenSaved)
    }

    /**
     * Asks for the days older than the newest page, once the gardener opens the diary.
     */
    fun loadOlderDays() {
        olderDaysWanted = true
        requestSync()
    }

    private fun readJournal(
        account: AccountApi,
        userId: String,
    ) {
        if (!book.gardenSaved || book.ledger.ownerId != userId) return
        val today = account.readToday()
        val newest = account.readAnsweredDays(before = null).orEmpty()
        val days = newest + olderDays(account, newest)
        keep {
            if (!it.gardenSaved || it.ledger.ownerId != userId) return@keep it
            val read = if (today == null) it else it.withToday(today, queue.snapshot())
            read.withAnsweredDays(days)
        }
    }

    private fun olderDays(
        account: AccountApi,
        newest: List<AnsweredDay>,
    ): List<AnsweredDay> {
        if (!olderDaysWanted) return emptyList()
        val held = book.diary.map { it.day } + newest.map { it.day }
        val older = readDaysBefore(account, held.minOrNull())
        olderDaysWanted = !older.reachedFirst
        return older.days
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
