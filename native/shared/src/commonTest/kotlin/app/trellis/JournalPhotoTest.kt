package app.trellis

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNotEquals
import kotlin.test.assertNull
import kotlin.test.assertTrue

class JournalPhotoTest {
    private val task = JournalPhoto(id = "a", day = "2026-06-01", taskId = "water")
    private val page = JournalPhoto(id = "b", day = "2026-06-01", taskId = "")

    @Test
    fun aPhotoMovesToThePageItsTaskIsAnsweredOn() {
        val kept = listOf(task.copy(state = PhotoState.Kept), page)
        val answered = photosAnswered(kept, "water", "2026-06-02")
        assertEquals(listOf("a"), photosOnPage(answered, "2026-06-02").map { it.id })
        assertEquals(PhotoState.MovedSinceKept, answered.first().state)
        assertEquals(page, answered.last())
        assertEquals(kept, photosAnswered(kept, "water", "2026-06-01"))
    }

    @Test
    fun todayShowsItsTasksPhotosAndTodaysPagePhotos() {
        val photos = listOf(task, page, page.copy(id = "c", day = "2026-05-31"), task.copy(id = "d", taskId = "feed"))
        assertEquals(listOf("a", "b"), photosBesideTask(photos, "water", "2026-06-01").map { it.id })
    }

    @Test
    fun aDayWithOnlyAPhotoStaysReachable() {
        val photos = listOf(page.copy(day = "2026-05-30"), page.copy(day = "2026-05-31"), page)
        assertEquals(listOf("2026-05-30"), photoOnlyDays(photos, listOf("2026-05-31"), "2026-06-01"))
    }

    @Test
    fun onlyWaitingPhotosAreSentAndEachOnce() {
        val photos = listOf(page.copy(state = PhotoState.OnlyOnThisPhone), page.copy(state = PhotoState.Kept), task)
        assertEquals(task, nextPhotoToSettle(savedGarden(photos), "me", emptyList()))
        assertNull(nextPhotoToSettle(savedGarden(photos), "me", listOf(task)))
    }

    @Test
    fun aPhotoOnlyOnThisPhoneIsNeverSentEvenWhenItMovesOrTheGardenIsReplaced() {
        val old = listOf(task.copy(state = PhotoState.OnlyOnThisPhone))
        val moved = photosSentAgain(photosAnswered(old, "water", "2026-06-02"))
        assertEquals("2026-06-02", moved.single().day)
        assertNull(nextPhotoToSettle(savedGarden(moved), "me", emptyList()))
    }

    @Test
    fun aRemovedPhotoLeavesEveryPageAndTheDiary() {
        val photos = photosWithout(listOf(task, page), task.id)
        assertEquals(emptyList(), photosOnPage(photos, task.day).filter { it.id == task.id })
        assertEquals(emptyList(), photosBesideTask(photos, task.taskId, task.day).filter { it.id == task.id })
        assertEquals(emptyList(), photoOnlyDays(photosWithout(listOf(task), task.id), emptyList(), "2027-01-01"))
    }

    @Test
    fun aPhotoRemovedBeforeOrWhileItIsSentIsOnlyEverDeleted() {
        val removed = photosWithout(listOf(task), task.id)
        val afterTheUpload = photosAfter(removed, task, PhotoAnswer.Kept)
        val next =
            nextPhotoToSettle(savedGarden(photosSentAgain(photosAnswered(afterTheUpload, "water", "2026-07-01"))), "me", listOf(task))
        assertEquals(PhotoState.Removing, next?.state)
        assertEquals(emptyList(), photosAfter(afterTheUpload, removed.single(), PhotoAnswer.Removed))
        assertEquals(removed, photosAfter(removed, removed.single(), PhotoAnswer.StopForNow))
    }

    @Test
    fun aRemovedPhotoIsNotFetchedBack() {
        val listed = listOf(task.copy(state = PhotoState.Kept))
        assertEquals(emptyList(), photosToFetch(listed, photosWithout(listed, task.id)))
    }

    @Test
    fun aPhotoRemovedOnAnotherPhoneLeavesThisOneAndIsNotSentBack() {
        val moved = photosAnswered(listOf(task.copy(state = PhotoState.Kept)), "water", "2026-07-01")
        assertEquals(moved, photosStillOnAccount(moved, listOf(task)))
        assertEquals(listOf(page), photosStillOnAccount(moved + page, emptyList()))
    }

    @Test
    fun aPhotoAtTheApisLimitFitsAndOneByteMoreDoesNot() {
        assertTrue(photoFits(4_194_304))
        assertFalse(photoFits(4_194_305))
    }

    @Test
    fun anOldPhotoOnlyOnThisPhoneGoesAtOnce() {
        assertEquals(emptyList(), photosWithout(listOf(task.copy(state = PhotoState.OnlyOnThisPhone)), task.id))
    }

    @Test
    fun onlyPhotosThisPhoneLacksAreFetchedNewestDayFirst() {
        val newer = page.copy(id = "c", day = "2026-06-03")
        assertEquals(listOf("c", "b"), photosToFetch(listOf(task, page, newer), listOf(task)).map { it.id })
    }

    @Test
    fun aPhotoThatMovedWhileItWasSentIsSentAgain() {
        val moved = photosAnswered(listOf(task), "water", "2026-06-02")
        val after = photosAfter(moved, task, PhotoAnswer.Kept)
        assertEquals(moved.single(), nextPhotoToSettle(savedGarden(after), "me", listOf(task)))
        assertEquals(PhotoState.Kept, photosAfter(moved, moved.single(), PhotoAnswer.Kept).single().state)
    }

    @Test
    fun photosSideBySideSitAtDifferentAngles() {
        (0..8).forEach { place -> assertNotEquals(photoTilt(place), photoTilt(place + 1)) }
    }

    private fun savedGarden(photos: List<JournalPhoto>): HeldPhotos =
        HeldPhotos(GardenLedger(ownerId = "me", gardenOnAccount = true), photos)
}
