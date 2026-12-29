package app.trellis

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

private const val PERSON_ID = "person-1"

class PhotoOrderTest {
    private val http = FakeAccountHttp(setOf("basil", "mint"))
    private val account = AccountApi(ApiClient("https://example.test", http), "session-token")
    private val photoClient = PhotoClient("https://example.test", http, "session-token")

    @Test
    fun aWaitingDeletionGoesBeforeAnyPhotoOfTheNextGarden() {
        syncOnce(listOf(gardenDraft("Basil")), held(GardenLedger(ownerId = PERSON_ID), "old"))
        http.requests.clear()
        val next = held(ledgerAfterGardenDeleted(savedLedger()), "new")
        val sent = syncOnce(listOf(gardenDraft("Mint")), next)
        assertEquals(listOf("DELETE /garden", "POST /garden", "GET /garden", "GET /journal/photos", "PUT /journal/photos/new"), calls())
        assertEquals(setOf("new"), http.photoIds.toSet())
        assertEquals(PhotoState.Kept, sent.photos.single().state)
    }

    @Test
    fun noPhotoGoesWhileTheDeletionCannotReachTheAccount() {
        val next = held(ledgerAfterGardenDeleted(savedLedger()), "new")
        http.failing = true
        val waiting = syncOnce(listOf(gardenDraft("Mint")), next)
        assertEquals(listOf("DELETE /garden"), calls())
        assertTrue(waiting.ledger.deleteWaiting)
        assertEquals(PhotoState.Waiting, waiting.photos.single().state)
    }

    @Test
    fun aPhotoRemovedWithNoSignalIsDeletedOnTheNextPassAndNeverSent() {
        val saved = GardenLedger(ownerId = PERSON_ID)
        val sent = syncOnce(listOf(gardenDraft("Basil")), held(saved, "a"))
        val removed = sent.copy(photos = photosWithout(sent.photos, "a"))
        http.failing = true
        val waiting = syncOnce(listOf(gardenDraft("Basil")), removed)
        assertEquals(removed.photos, waiting.photos)
        http.failing = false
        http.requests.clear()
        val done = syncOnce(listOf(gardenDraft("Basil")), waiting)
        assertEquals("DELETE /journal/photos/a", calls().last())
        assertEquals(emptyList(), calls().filter { it.startsWith("PUT /journal/photos") })
        assertEquals(emptyList(), done.photos)
        assertEquals(emptySet(), http.photoIds.toSet())
    }

    @Test
    fun noPhotoGoesToAnotherPersonOrBeforeTheGardenerChoosesAGarden() {
        val saved = held(GardenLedger(ownerId = PERSON_ID, gardenOnAccount = true), "new")
        assertTrue(photosMayMove(saved, PERSON_ID))
        assertEquals(null, nextPhotoToSettle(saved, "person-2", emptyList()))
        syncOnce(listOf(gardenDraft("Basil")), held(GardenLedger(ownerId = PERSON_ID), "old"))
        http.requests.clear()
        syncOnce(listOf(gardenDraft("Mint")), held(GardenLedger(ownerId = PERSON_ID), "new"))
        assertEquals(emptyList(), calls().filter { "photos" in it })
    }

    @Test
    fun theGardenKeptInPlaceOfTheAccountsSendsItsPhotosAgain() {
        val kept = held(GardenLedger(ownerId = PERSON_ID), "mine").let { it.copy(photos = photosAnsweredKept(it.photos)) }
        val chosen = HeldPhotos(ledgerAfterGardenDeleted(kept.ledger), photosSentAgain(kept.photos))
        syncOnce(listOf(gardenDraft("Mint")), chosen)
        assertEquals("PUT /journal/photos/mine", calls().last())
    }

    private fun savedLedger(): GardenLedger = GardenLedger(ownerId = PERSON_ID, accountChecked = true, gardenOnAccount = true)

    private fun photosAnsweredKept(photos: List<JournalPhoto>): List<JournalPhoto> = photos.map { it.copy(state = PhotoState.Kept) }

    private fun held(
        ledger: GardenLedger,
        photoId: String,
    ): HeldPhotos = HeldPhotos(ledger, listOf(JournalPhoto(photoId, "2026-12-29", "")))

    /**
     * Runs one pass in the order both phones use: the garden first, then the
     * account's list of photos, then each photo the ledger lets go.
     */
    private fun syncOnce(
        drafts: List<SetupDraft>,
        before: HeldPhotos,
    ): HeldPhotos {
        val ledger = syncGarden(account, drafts, trackGarden(before.ledger, drafts, emptyList())).ledger
        var held = before.copy(ledger = ledger)
        if (!photosMayMove(held, PERSON_ID)) return held
        val onAccount = photoClient.list() ?: return held
        held = held.copy(photos = photosStillOnAccount(held.photos, onAccount))
        val tried = mutableListOf<JournalPhoto>()
        while (true) {
            val photo = nextPhotoToSettle(held, PERSON_ID, tried) ?: return held
            tried += photo
            held = held.copy(photos = photosAfter(held.photos, photo, photoClient.settle(photo, byteArrayOf(1))))
        }
    }

    private fun calls(): List<String> = http.requests.map { "${it.method} ${it.url.substringAfter("example.test").substringBefore("?")}" }
}
