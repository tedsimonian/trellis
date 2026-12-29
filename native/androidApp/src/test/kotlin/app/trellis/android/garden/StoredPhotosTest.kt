package app.trellis.android.garden

import app.trellis.JournalPhoto
import app.trellis.PhotoState
import org.json.JSONArray
import org.json.JSONObject
import kotlin.test.Test
import kotlin.test.assertEquals

private const val TODAY = "2026-12-22"

private fun photoOn(day: String): JournalPhoto =
    JournalPhoto(id = "photo-$day", ownerId = "me", day = day, taskId = "pinch", state = PhotoState.Kept)

class StoredPhotosTest {
    @Test
    fun aStoredPhotoReadsBackAfterARestart() {
        val book = PhoneBook(photos = listOf(photoOn(TODAY)))

        val read = bookFromJson(JSONObject(bookToJson(book).toString()))

        assertEquals(book.photos, read.photos)
    }

    @Test
    fun aPhotoStoredAsAPickerAddressIsLeftBehind() {
        val old = JSONObject().put("uri", "content://picker/1").put("tiltDegrees", 4.0).put("taskId", "pinch")

        val read = bookFromJson(JSONObject().put("photos", JSONArray(listOf(old))))

        assertEquals(emptyList(), read.photos)
    }

    @Test
    fun theDiaryListsAnEarlierDayThatHoldsOnlyAPhoto() {
        val written = CachedDiaryDay("2026-12-20", null, listOf("Pinch the basil"), listOf("done"))
        val book = PhoneBook(diary = listOf(written), photos = listOf(photoOn("2026-12-21"), photoOn(TODAY)))

        assertEquals(listOf("2026-12-21", "2026-12-20"), book.diaryPages(TODAY).map { it.day })
    }
}
