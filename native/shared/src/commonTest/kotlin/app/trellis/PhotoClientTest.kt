package app.trellis

import kotlin.test.Test
import kotlin.test.assertContentEquals
import kotlin.test.assertEquals
import kotlin.test.assertNull

class PhotoClientTest {
    private val photo = JournalPhoto(id = "p1", day = "2026-06-01", taskId = "water")
    private val jpeg = byteArrayOf(1, 2, 3)

    @Test
    fun aPhotoGoesUpAsItsOwnBytesUnderItsOwnName() {
        val http = AnsweringHttp(200)
        assertEquals(PhotoAnswer.Kept, client(http).settle(photo, jpeg))
        val sent = http.requests.single()
        assertEquals("PUT", sent.method)
        assertEquals("https://api.example/journal/photos/p1?day=2026-06-01&task_id=water", sent.url)
        assertEquals("Bearer token", sent.headers["Authorization"])
        assertContentEquals(jpeg, bodyBytes(sent))
    }

    @Test
    fun aTaskTheApiDoesNotHoldLeavesThePhotoOnThePage() {
        val http = AnsweringHttp(404, 200)
        assertEquals(PhotoAnswer.Kept, client(http).settle(photo, jpeg))
        assertEquals("https://api.example/journal/photos/p1?day=2026-06-01", http.requests.last().url)
    }

    @Test
    fun aPhotoWaitsUnlessTheApiKeepsOrRefusesIt() {
        val answers = listOf(null, 401, 404, 500, 413, 415).map { client(AnsweringHttp(it)).settle(page(), jpeg) }
        assertEquals(
            listOf(
                PhotoAnswer.StopForNow,
                PhotoAnswer.StopForNow,
                PhotoAnswer.TryLater,
                PhotoAnswer.TryLater,
                PhotoAnswer.Refused,
                PhotoAnswer.Refused,
            ),
            answers,
        )
    }

    @Test
    fun aRemovedPhotoIsDeletedAndNeverUploaded() {
        val removing = photo.copy(state = PhotoState.Removing)
        val http = AnsweringHttp(200)
        assertEquals(PhotoAnswer.Removed, client(http).settle(removing, jpeg))
        assertEquals("DELETE https://api.example/journal/photos/p1", http.requests.single().let { "${it.method} ${it.url}" })
        assertNull(bodyBytes(http.requests.single()))
        assertEquals(PhotoAnswer.Removed, client(AnsweringHttp(404)).settle(removing, null))
        val waiting = listOf(null, 401, 500).map { client(AnsweringHttp(it)).settle(removing, null) }
        assertEquals(listOf(PhotoAnswer.StopForNow, PhotoAnswer.StopForNow, PhotoAnswer.TryLater), waiting)
    }

    @Test
    fun theAccountsPhotosComeDownAsTheyWereStored() {
        val image = byteArrayOf(-1, -40, 0, 127)
        val listed =
            """{"photos":[{"id":"p1","local_date":"2026-06-01","task_id":"water","taken_at":"x"},""" +
                """{"id":"p2","local_date":"2026-06-02","task_id":null,"taken_at":"x"}]}"""
        val photos = PhotoClient("https://api.example", { HttpResponse(200, listed) }, "token").list()
        assertEquals(listOf(photo.copy(state = PhotoState.Kept), JournalPhoto("p2", "2026-06-02", "", PhotoState.Kept)), photos)
        assertContentEquals(image, PhotoClient("https://api.example", { HttpResponse(200, image) }, "token").read("p1")?.jpeg)
    }

    @Test
    fun aPhotoThatDidNotComeDownIsNotAnEmptyAccount() {
        assertNull(client(AnsweringHttp(500)).list())
        assertNull(client(AnsweringHttp(null)).read("p1"))
        assertNull(client(AnsweringHttp(404)).read("p1")!!.jpeg)
    }

    private fun page(): JournalPhoto = photo.copy(taskId = "")

    private fun client(http: HttpCall): PhotoClient = PhotoClient("https://api.example", http, "token")
}

private class AnsweringHttp(
    private vararg val statuses: Int?,
) : HttpCall {
    val requests = mutableListOf<HttpRequest>()

    override fun send(request: HttpRequest): HttpResponse? {
        requests += request
        return statuses[(requests.size - 1).coerceAtMost(statuses.lastIndex)]?.let { HttpResponse(it, "") }
    }
}
