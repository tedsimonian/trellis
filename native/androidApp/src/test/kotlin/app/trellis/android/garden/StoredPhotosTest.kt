package app.trellis.android.garden

import app.trellis.JournalPhoto
import app.trellis.PhotoState
import app.trellis.photosOnPage
import app.trellis.photosWithout
import org.json.JSONArray
import org.json.JSONObject
import kotlin.test.Test
import kotlin.test.assertEquals

private const val TODAY = "2026-12-22"

private fun photoOn(day: String): JournalPhoto = JournalPhoto(id = "photo-$day", day = day, taskId = "pinch", state = PhotoState.Kept)

class StoredPhotosTest {
    @Test
    fun aStoredPhotoReadsBackAfterARestart() {
        val book = PhoneBook(photos = listOf(photoOn(TODAY)))

        val read = bookFromJson(JSONObject(bookToJson(book).toString()))

        assertEquals(book.photos, read.photos)
    }

    @Test
    fun aRemovalStillWaitsAfterARestart() {
        val book = PhoneBook(photos = photosWithout(listOf(photoOn(TODAY)), "photo-$TODAY"))

        val read = bookFromJson(JSONObject(bookToJson(book).toString()))

        assertEquals(listOf(PhotoState.Removing), read.photos.map { it.state })
        assertEquals(emptyList(), photosOnPage(read.photos, TODAY))
    }

    @Test
    fun aPhotoStoredAsAPickerAddressIsLeftBehind() {
        val old = JSONObject().put("uri", "content://picker/1").put("tiltDegrees", 4.0).put("taskId", "pinch")

        val read = bookFromJson(JSONObject().put("photos", JSONArray(listOf(old))))

        assertEquals(emptyList(), read.photos)
    }

    @Test
    fun aPhotoInABookPutAwayForSomeoneElseKeepsItsImage() {
        val open = PhoneBook(photos = listOf(photoOn(TODAY)))
        val putAway = PhoneBook(photos = listOf(photoOn("2026-12-01")))

        val ids = photoIdsIn(listOf(open, putAway).map { bookToJson(it).toString() })

        assertEquals(listOf("photo-$TODAY", "photo-2026-12-01"), ids)
    }

    @Test
    fun theDiaryListsAnEarlierDayThatHoldsOnlyAPhoto() {
        val written = CachedDiaryDay("2026-12-20", null, listOf(entryFromLines("Pinch the basil", "done")))
        val book = PhoneBook(diary = listOf(written), photos = listOf(photoOn("2026-12-21"), photoOn(TODAY)))

        assertEquals(listOf("2026-12-21", "2026-12-20"), book.diaryPages(TODAY).map { it.day })
    }
}
