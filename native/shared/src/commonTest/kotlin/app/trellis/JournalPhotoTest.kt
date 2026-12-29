package app.trellis

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotEquals
import kotlin.test.assertNull

class JournalPhotoTest {
    private val task = JournalPhoto(id = "a", ownerId = "me", day = "2026-06-01", taskId = "water")
    private val page = JournalPhoto(id = "b", ownerId = "me", day = "2026-06-01", taskId = "")

    @Test
    fun aPhotoMovesToThePageItsTaskIsAnsweredOn() {
        val kept = listOf(task.copy(state = PhotoState.Kept), page)
        val answered = photosAnswered(kept, "water", "2026-06-02")
        assertEquals(listOf("a"), photosOnPage(answered, "2026-06-02").map { it.id })
        assertEquals(PhotoState.Waiting, answered.first().state)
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
    fun onlyTheOwnersUnsettledPhotosAreSentAndEachOnce() {
        val photos = listOf(page.copy(ownerId = "someone else"), page.copy(state = PhotoState.Kept), task)
        assertEquals(task, nextPhotoToSend(photos, "me", emptyList()))
        assertNull(nextPhotoToSend(photos, "me", listOf(task)))
    }

    @Test
    fun aPhotoKeptBeforePhotosHadOwnersIsSentOnceSomeoneSignsIn() {
        val photos = listOf(page.copy(ownerId = ""), task.copy(ownerId = "someone else"))
        assertNull(nextPhotoToSend(photos, "me", emptyList()))
        assertEquals(page, nextPhotoToSend(photosClaimed(photos, "me"), "me", emptyList()))
    }

    @Test
    fun aRemovalThatCannotGoYetIsTriedOnTheNextPass() {
        val removed = photosRemoved(listOf(task.copy(state = PhotoState.Kept)))
        val after = photosAfter(removed, removed.single(), PhotoAnswer.TryLater)
        assertEquals(removed.single(), nextPhotoToSend(after, "me", emptyList()))
    }

    @Test
    fun aPhotoThatMovedWhileItWasSentIsSentAgain() {
        val moved = photosAnswered(listOf(task), "water", "2026-06-02")
        val after = photosAfter(moved, task, PhotoAnswer.Kept)
        assertEquals(moved.single(), nextPhotoToSend(after, "me", listOf(task)))
        assertEquals(PhotoState.Kept, photosAfter(moved, moved.single(), PhotoAnswer.Kept).single().state)
    }

    @Test
    fun aRemovedPhotoLeavesThePageAtOnceAndTheBookWhenTheApiAnswers() {
        val removed = photosRemoved(listOf(page))
        assertEquals(emptyList(), photosOnPage(removed, page.day))
        assertEquals(removed, photosAfter(removed, removed.single(), PhotoAnswer.StopForNow))
        assertEquals(emptyList(), photosAfter(removed, removed.single(), PhotoAnswer.Kept))
    }

    @Test
    fun photosSideBySideSitAtDifferentAngles() {
        (0..8).forEach { place -> assertNotEquals(photoTilt(place), photoTilt(place + 1)) }
    }
}
